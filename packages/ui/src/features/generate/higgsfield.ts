import { httpFetch } from '../../lib/http'
import {
    AccessError,
    GenerationError,
    moderationError,
    nothingToFollowError,
    offlineError,
    unexpectedError,
} from './errors'
import type { KeyVerification } from './openai'
import type { EngineRequest } from './request'
import { awaitJob, fanOut, fetchBinary, readJson, submitOrResume, wait } from './shared'

/**
 * The Higgsfield API: hand a run in, ask about it until it is done, download
 * the file. Every model has its own endpoint and they all answer alike.
 *
 * References are left out. Higgsfield only takes them as links, and the upload
 * that makes one goes to a host the shell does not let anything be sent to.
 */

const API_ROOT = 'https://api.higgsfield.ai'

/** How long a finished file waits for its price. */
const PRICE_MS = 5000

const ENDPOINTS: Readonly<Record<string, string>> = {
    'soul-v2': 'higgsfield-ai/soul/v2/standard',
    'soul-cinema': 'higgsfield-ai/soul/cinema',
    'cinema-studio-4': 'higgsfield/cinema-studio/4.0',
}

type Credentials = EngineRequest['credentials']

function headersOf(credentials: Credentials): Readonly<Record<string, string>> {
    return { Authorization: `Key ${credentials['keyId'] ?? ''}:${credentials['apiKey'] ?? ''}` }
}

function toGenerationError(status: number): GenerationError {
    if (status === 403) {
        return new AccessError(
            'Your Higgsfield balance is too low for this. Top it up in the Higgsfield console.',
        )
    }

    if (status === 429) {
        return new GenerationError(
            'Your Higgsfield queue is full. Wait until something is done and try again.',
        )
    }

    return unexpectedError('Higgsfield', status)
}

/** The same for a run and for the question what it costs. */
function bodyOf(request: EngineRequest) {
    return {
        prompt: request.prompt,
        aspect_ratio: request.ratio,
        resolution: request.resolution,
        ...(request.mode === 'video' ? { duration: request.durationSeconds } : {}),
    }
}

const endpointOf = ({ modelId }: EngineRequest) => ENDPOINTS[modelId] ?? modelId

/** Hands the run in and returns its id. */
async function submit(request: EngineRequest): Promise<string> {
    let response: Response

    try {
        response = await httpFetch(`${API_ROOT}/${endpointOf(request)}`, {
            headers: headersOf(request.credentials),
            json: bodyOf(request),
        })
    } catch (error: unknown) {
        throw offlineError('Higgsfield', error)
    }

    if (!response.ok) {
        throw toGenerationError(response.status)
    }

    const taken = (await readJson(response)) as { readonly request_id?: string } | null

    if (typeof taken?.request_id !== 'string' || taken.request_id === '') {
        throw nothingToFollowError('Higgsfield')
    }

    return taken.request_id
}

interface RunState {
    readonly status?: string
    readonly images?: readonly { readonly url?: string }[]
    readonly video?: { readonly url?: string }
}

/** One answer about a run: where its file is, or null while it is being made. */
async function readFileUrl(response: Response): Promise<string | null> {
    if (!response.ok) {
        throw toGenerationError(response.status)
    }

    const state = (await readJson(response)) as RunState | null

    if (state?.status === 'nsfw') {
        throw moderationError('Higgsfield')
    }

    if (state?.status === 'failed' || state?.status === 'canceled') {
        throw new GenerationError('Higgsfield could not make this one. Try again.')
    }

    if (state?.status !== 'completed') {
        return null
    }

    const url = state.video?.url ?? state.images?.[0]?.url

    if (typeof url !== 'string' || url === '') {
        throw new GenerationError('Higgsfield finished this one but returned no file.')
    }

    return url
}

/** Higgsfield publishes no prices and a finished run does not name its own, so it is asked for. */
async function askPrice(request: EngineRequest): Promise<number | undefined> {
    const response = await httpFetch(`${API_ROOT}/estimate/${endpointOf(request)}`, {
        headers: headersOf(request.credentials),
        json: bodyOf(request),
    }).catch(() => null)
    const price = response?.ok === true ? await readJson(response) : null
    const usd = (price as { readonly usd?: string } | null)?.usd

    return typeof usd === 'string' ? Number(usd) : undefined
}

/** Waits for a run that was handed in and downloads it. Only a finished one is charged for. */
async function collect(request: EngineRequest, id: string, fallbackType: string): Promise<Blob> {
    const url = await awaitJob({
        provider: 'Higgsfield',
        url: `${API_ROOT}/requests/${encodeURIComponent(id)}/status`,
        headers: headersOf(request.credentials),
        intervalMs: 3000,
        minutes: 20,
        read: readFileUrl,
    })
    // The file is paid for and has to come in, so without an answer the run just has no price.
    const usd = await Promise.race([askPrice(request), wait(PRICE_MS)])

    if (usd !== undefined && Number.isFinite(usd)) {
        request.onCharged?.(usd)
    }

    return fetchBinary('Higgsfield', url, fallbackType)
}

/** The Soul models make one or four pictures in a run, so two or three are that many runs. */
export function generateHiggsfieldImages(request: EngineRequest): Promise<Blob[]> {
    return fanOut(request, async (one) => {
        const id = await submit(one)
        one.onAccepted?.()

        return collect(one, id, 'image/png')
    })
}

export async function generateHiggsfieldVideo(request: EngineRequest): Promise<Blob[]> {
    const id = await submitOrResume(request, () => submit(request))

    return [await collect(request, id, 'video/mp4')]
}

/** A free call that needs a key: the list of Soul's styles. */
export async function verifyHiggsfieldKey(
    _secret: string,
    credentials: Credentials,
): Promise<KeyVerification> {
    if ((credentials['keyId'] ?? '') === '') {
        return { ok: false, message: 'Higgsfield also needs the key ID.' }
    }

    const response = await httpFetch(`${API_ROOT}/v1/text2image/soul-styles/v2`, {
        headers: headersOf(credentials),
    }).catch(() => null)

    if (response === null) {
        return {
            ok: false,
            message: 'Could not reach Higgsfield. Check your connection and try again.',
        }
    }

    if (response.status === 401) {
        return {
            ok: false,
            message: 'Higgsfield rejected this key. Copy the key ID and the secret again.',
        }
    }

    return response.ok
        ? { ok: true }
        : { ok: false, message: `Higgsfield returned an unexpected error (${response.status}).` }
}
