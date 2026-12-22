import { httpFetch } from '../../lib/http'
import { bflImagePayload } from './bfl-image-payload'
import { GenerationError, moderationError, offlineError, unexpectedError } from './errors'
import type { KeyVerification } from './openai'
import type { EngineRequest } from './request'
import { awaitJob, fanOut, fetchBinary, readJson } from './shared'

/**
 * The Black Forest Labs API. Every model is async: POST returns a polling
 * URL, `Ready` carries a signed delivery URL that lives ten minutes, so the
 * result is fetched the moment it appears. Video rides the same task flow from
 * `./bfl-video`, just slower.
 */

const API_ROOT = 'https://api.bfl.ai/v1'

/** Catalog id → endpoint path segment. */
const WIRE_MODEL_IDS: Readonly<Record<string, string>> = {
    'flux-2-pro': 'flux-2-pro',
    // Fast is a body field on the same endpoint, not a model of its own.
    'flux-3-1-image': 'flux-3.1-image',
    'flux-3-1-image-fast': 'flux-3.1-image',
    'flux-1-kontext-pro': 'flux-kontext-pro',
    'flux-pro-1-1': 'flux-pro-1.1',
}

interface BflTask {
    readonly polling_url?: string
    /** What the run costs, in credits. */
    readonly cost?: number | null
    readonly status?: string
    readonly result?: { readonly sample?: string }
}

/** Black Forest Labs counts in credits of one cent. */
const USD_PER_CREDIT = 0.01

function headersOf(request: EngineRequest): Readonly<Record<string, string>> {
    return { 'x-key': request.credentials['apiKey'] ?? '' }
}

function toGenerationError(response: Response): GenerationError {
    if (response.status === 401 || response.status === 403) {
        return new GenerationError('Black Forest Labs rejected the API key. Check it in Settings.')
    }

    if (response.status === 402) {
        return new GenerationError(
            'Your Black Forest Labs account is out of credits. Top up in the BFL portal.',
        )
    }

    if (response.status === 429) {
        return new GenerationError(
            'Black Forest Labs is rate limiting this key. Give it a moment and try again.',
        )
    }

    return unexpectedError('Black Forest Labs', response.status)
}

/** A run Black Forest Labs has taken: where to ask about it, and its price in credits. */
export interface BflJob {
    /** Tied to the region that took the run, so it is used as it came. */
    readonly pollingUrl: string
    readonly credits?: number | null | undefined
}

/** Hands a run in. */
export async function submitBfl(
    request: EngineRequest,
    path: string,
    json: Record<string, unknown>,
): Promise<BflJob> {
    let created: Response

    try {
        created = await httpFetch(`${API_ROOT}/${path}`, { headers: headersOf(request), json })
    } catch {
        throw offlineError('Black Forest Labs')
    }

    if (!created.ok) {
        throw toGenerationError(created)
    }

    const task = (await readJson(created)) as BflTask | null

    if (typeof task?.polling_url !== 'string' || task.polling_url === '') {
        throw new GenerationError(
            'Black Forest Labs accepted the run but returned no job to follow.',
        )
    }

    return { pollingUrl: task.polling_url, credits: task.cost }
}

/** One answer about a run: the finished task, or null while it renders. */
async function readTask(response: Response): Promise<BflTask | null> {
    if (!response.ok) {
        throw toGenerationError(response)
    }

    const task = (await readJson(response)) as BflTask | null

    if (task?.status === 'Request Moderated' || task?.status === 'Content Moderated') {
        throw moderationError('Black Forest Labs')
    }

    if (task?.status === 'Error' || task?.status === 'Task not found') {
        throw new GenerationError('Black Forest Labs could not finish this run.')
    }

    // Pending, Reasoning and Generating all mean "keep waiting".
    return task?.status === 'Ready' ? task : null
}

/** Waits for a run, reports what it cost and downloads the file. */
export async function collectBfl(
    request: EngineRequest,
    { credits, pollingUrl }: BflJob,
    { minutes, type }: { readonly minutes: number; readonly type: string },
): Promise<Blob> {
    const { cost, result } = await awaitJob({
        provider: 'Black Forest Labs',
        url: pollingUrl,
        headers: headersOf(request),
        intervalMs: 1500,
        minutes,
        read: readTask,
    })
    // The price can still move while a run renders, so the settled one wins.
    const charged = cost ?? credits

    if (typeof charged === 'number') {
        request.onCharged?.(charged * USD_PER_CREDIT)
    }

    if (typeof result?.sample !== 'string' || result.sample === '') {
        throw new GenerationError('Black Forest Labs finished the run but returned nothing.')
    }

    return fetchBinary('Black Forest Labs', result.sample, type)
}

/** One image per task, so a multi-image run is parallel tasks. */
async function generateOneImage(request: EngineRequest): Promise<Blob> {
    const path = WIRE_MODEL_IDS[request.modelId] ?? request.modelId
    const job = await submitBfl(request, path, await bflImagePayload(request))

    return collectBfl(request, job, { minutes: 5, type: 'image/png' })
}

export function generateBflImages(request: EngineRequest): Promise<Blob[]> {
    return fanOut(request, () => generateOneImage(request))
}

/** A free authenticated call: the account's credit balance. */
export async function verifyBflKey(apiKey: string): Promise<KeyVerification> {
    let response: Response

    try {
        response = await httpFetch(`${API_ROOT}/credits`, { headers: { 'x-key': apiKey } })
    } catch {
        return {
            ok: false,
            message: 'Could not reach Black Forest Labs. Check your connection and try again.',
        }
    }

    if (response.ok) {
        return { ok: true }
    }

    if (response.status === 401 || response.status === 403) {
        return {
            ok: false,
            message: 'Black Forest Labs rejected this key. Paste the full key from the BFL portal.',
        }
    }

    return {
        ok: false,
        message: `Black Forest Labs returned an unexpected error (${response.status}).`,
    }
}
