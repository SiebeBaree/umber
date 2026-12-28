import { httpFetch } from '../../lib/http'
import { encodeDataUri } from './base64'
import {
    GenerationError,
    moderationError,
    nothingToFollowError,
    offlineError,
    unexpectedError,
} from './errors'
import type { KeyVerification } from './openai'
import type { EngineRequest } from './request'
import { awaitJob, fetchBinary, readJson } from './shared'

/**
 * The Runway API, whichever model runs on it: POST creates a task, `/tasks/{id}`
 * is polled until it succeeds, and the output is a short-lived signed URL
 * downloaded straight away.
 */

const API_ROOT = 'https://api.dev.runwayml.com/v1'

/** Runway versions its API by date; this is the current documented value. */
const API_VERSION = '2024-11-06'

/** Runway counts in credits of one cent. */
const USD_PER_CREDIT = 0.01

/** The most characters one picture may take up as a data URI. */
const MAX_IMAGE_CHARACTERS = 5 * 1024 * 1024

export type RunwayBody = Readonly<Record<string, unknown>>

function headersFor(apiKey: string): Readonly<Record<string, string>> {
    return { Authorization: `Bearer ${apiKey}`, 'X-Runway-Version': API_VERSION }
}

function headersOf(request: EngineRequest): Readonly<Record<string, string>> {
    return headersFor(request.credentials['apiKey'] ?? '')
}

interface RunwayRefusal {
    readonly error?: string
    readonly reason?: string
}

/** Runway files a refused prompt and an empty account under the same 400 as a bad request. */
async function toGenerationError(response: Response): Promise<GenerationError> {
    if (response.status === 429) {
        return new GenerationError(
            'Runway is getting too many requests from this key. Wait a minute and try again.',
        )
    }

    const body = (await readJson(response)) as RunwayRefusal | null

    if (body?.reason?.startsWith('SAFETY') === true) {
        return moderationError('Runway')
    }

    if (body?.reason === 'DEPRECATED_MODEL') {
        return unexpectedError('Runway', 404)
    }

    if (response.status === 400 && /credits/iu.test(body?.error ?? '')) {
        return new GenerationError(
            'Your Runway account is out of credits. Add some in the developer portal and try again.',
        )
    }

    return unexpectedError('Runway', response.status)
}

interface RunwayTask {
    readonly id?: string
    readonly status?: string
    readonly output?: readonly string[]
    readonly failureCode?: string
    readonly cost?: { readonly credits?: number }
}

/** A still the way Runway takes it, refused here when it is too large to send. */
export async function runwayImage(file: File): Promise<string> {
    const uri = await encodeDataUri(file)

    if (uri.length > MAX_IMAGE_CHARACTERS) {
        throw new GenerationError(
            'Runway takes pictures up to 3.9 MB. Use a smaller one or save it as a JPEG.',
        )
    }

    return uri
}

/** The frames as Runway wants them: explicitly positioned entries. */
export async function positionedFrames({
    firstFrame,
    lastFrame,
}: EngineRequest): Promise<readonly { readonly uri: string; readonly position: string }[]> {
    return [
        ...(firstFrame === undefined
            ? []
            : [{ uri: await runwayImage(firstFrame), position: 'first' }]),
        ...(lastFrame === undefined
            ? []
            : [{ uri: await runwayImage(lastFrame), position: 'last' }]),
    ]
}

/** Hands a run in and returns its task id. */
export async function createRunwayTask(
    request: EngineRequest,
    path: 'text_to_image' | 'text_to_video' | 'image_to_video',
    json: RunwayBody,
): Promise<string> {
    let response: Response

    try {
        response = await httpFetch(`${API_ROOT}/${path}`, { headers: headersOf(request), json })
    } catch (error: unknown) {
        throw offlineError('Runway', error)
    }

    if (!response.ok) {
        throw await toGenerationError(response)
    }

    const task = (await readJson(response)) as RunwayTask | null

    if (typeof task?.id !== 'string' || task.id === '') {
        throw nothingToFollowError('Runway')
    }

    return task.id
}

/** Asks Runway to stop with a task. It says nothing back that anyone waits for. */
export async function cancelRunwayTask(apiKey: string, taskId: string): Promise<void> {
    await httpFetch(`${API_ROOT}/tasks/${taskId}`, {
        method: 'DELETE',
        headers: headersFor(apiKey),
    })
}

function toFailure({ failureCode = '' }: RunwayTask): GenerationError {
    if (failureCode.includes('SAFETY')) {
        return moderationError('Runway')
    }

    return new GenerationError(
        failureCode === 'ASSET.INVALID'
            ? 'Runway could not read one of your pictures. Try another one.'
            : 'Runway could not finish this one. Try again.',
    )
}

/** One answer about a task: the finished one, or null while it waits or renders. */
async function readTask(response: Response): Promise<RunwayTask | null> {
    if (!response.ok) {
        throw await toGenerationError(response)
    }

    const task = (await readJson(response)) as RunwayTask | null

    if (task?.status === 'FAILED' || task?.status === 'CANCELLED') {
        throw toFailure(task)
    }

    // PENDING, THROTTLED and RUNNING all just mean "keep waiting".
    return task?.status === 'SUCCEEDED' ? task : null
}

/** Waits for a task, reports what it cost and downloads the file. */
export async function collectRunwayTask(
    request: EngineRequest,
    taskId: string,
    { minutes, type }: { readonly minutes: number; readonly type: string },
): Promise<Blob> {
    const { cost, output } = await awaitJob({
        provider: 'Runway',
        url: `${API_ROOT}/tasks/${taskId}`,
        headers: headersOf(request),
        intervalMs: 5000,
        minutes,
        read: readTask,
    })

    if (typeof cost?.credits === 'number') {
        request.onCharged?.(cost.credits * USD_PER_CREDIT)
    }

    const url = output?.[0]

    if (typeof url !== 'string' || url === '') {
        throw new GenerationError('Runway finished the run but returned nothing.')
    }

    return fetchBinary('Runway', url, type)
}

/** A free authenticated call: the org profile, which also proves the key. */
export async function verifyRunwayKey(apiKey: string): Promise<KeyVerification> {
    let response: Response

    try {
        response = await httpFetch(`${API_ROOT}/organization`, { headers: headersFor(apiKey) })
    } catch {
        return {
            ok: false,
            message: 'Could not reach Runway. Check your connection and try again.',
        }
    }

    if (response.ok) {
        return { ok: true }
    }

    if (response.status === 401) {
        return {
            ok: false,
            message: 'Runway rejected this key. Paste the full key from the developer portal.',
        }
    }

    return { ok: false, message: `Runway returned an unexpected error (${response.status}).` }
}
