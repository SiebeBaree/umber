import { httpFetch } from '../../lib/http'
import { GenerationError, offlineError, unexpectedError } from './errors'
import type { KeyVerification } from './openai'
import type { EngineRequest } from './request'
import { fanOut, fetchBinary, poll, readJson } from './shared'

/**
 * The ImagineArt API: submit an image job, poll it to completion, download
 * the signed result URL. ImagineArt 2.0 is text-to-image here; the edit
 * model takes image URLs, so reference files would need the asset-upload
 * flow first, which this integration does not add.
 */

const API_ROOT = 'https://api.imagine.art/v1'

const WIRE_MODEL_IDS: Readonly<Record<string, string>> = {
    'imagineart-2-0': 'imagineart-2.0',
}

interface GenerationResponse {
    readonly data?: {
        readonly id?: string
        readonly status?: string
        readonly images?: readonly { readonly url?: string }[]
    }
}

function headersOf(request: EngineRequest): Readonly<Record<string, string>> {
    return {
        Authorization: `Bearer ${request.credentials['apiKey'] ?? ''}`,
        Accept: 'application/json',
    }
}

function toGenerationError(response: Response): GenerationError {
    if (response.status === 401 || response.status === 403) {
        return new GenerationError('ImagineArt rejected the API key. Check it in Settings.')
    }

    if (response.status === 402) {
        return new GenerationError(
            'Your ImagineArt account is out of credits. Top up on the ImagineArt platform.',
        )
    }

    if (response.status === 429) {
        return new GenerationError(
            'ImagineArt is rate limiting this key. Give it a moment and try again.',
        )
    }

    return unexpectedError('ImagineArt', response.status)
}

/** Submits one image job and returns its generation id. */
async function submitJob(request: EngineRequest): Promise<string> {
    let response: Response

    try {
        response = await httpFetch(`${API_ROOT}/image/generate`, {
            headers: headersOf(request),
            json: {
                model: WIRE_MODEL_IDS[request.modelId] ?? request.modelId,
                input: { prompt: request.prompt, aspect_ratio: request.ratio },
            },
        })
    } catch {
        throw offlineError('ImagineArt')
    }

    if (!response.ok) {
        throw toGenerationError(response)
    }

    const submitted = (await readJson(response)) as GenerationResponse | null
    const id = submitted?.data?.id

    if (typeof id !== 'string' || id === '') {
        throw new GenerationError('ImagineArt returned no job for this prompt. Try again.')
    }

    return id
}

/** Checks a job once: the signed image URL when it is done, null while it runs. */
async function checkJob(request: EngineRequest, id: string): Promise<string | null> {
    let response: Response

    try {
        response = await httpFetch(`${API_ROOT}/generations/${encodeURIComponent(id)}/status`, {
            headers: headersOf(request),
        })
    } catch {
        throw offlineError('ImagineArt')
    }

    // Polls count toward the rate limit; a 429 here means wait, not fail.
    if (response.status === 429) {
        return null
    }

    if (!response.ok) {
        throw toGenerationError(response)
    }

    const body = (await readJson(response)) as GenerationResponse | null

    if (body?.data?.status === 'failed') {
        throw new GenerationError(
            'ImagineArt could not make this one. Try describing it differently.',
        )
    }

    if (body?.data?.status !== 'completed') {
        return null
    }

    const imageUrl = body.data.images?.[0]?.url

    if (typeof imageUrl !== 'string' || imageUrl === '') {
        throw new GenerationError('ImagineArt returned no image for this prompt.')
    }

    return imageUrl
}

/** One image per job, so a multi-image run is parallel jobs. */
async function generateOneImage(request: EngineRequest): Promise<Blob> {
    // The model caps prompts at 2,000 characters; refuse before submitting
    // a job that can only come back as a 400.
    if ([...request.prompt].length > 2000) {
        throw new GenerationError(
            'ImagineArt prompts are capped at 2,000 characters. Shorten this one and try again.',
        )
    }

    const id = await submitJob(request)
    const url = await poll({
        intervalMs: 3000,
        timeoutMs: 600_000,
        timeoutMessage: 'ImagineArt took too long to finish this one. Try again.',
        check: () => checkJob(request, id),
    })

    return fetchBinary('ImagineArt', url, 'image/png')
}

export function generateImagineArtImages(request: EngineRequest): Promise<Blob[]> {
    return fanOut(request, () => generateOneImage(request))
}

/** A free authenticated call: the model list rejects an invalid key with 401. */
export async function verifyImagineArtKey(apiKey: string): Promise<KeyVerification> {
    let response: Response

    try {
        response = await httpFetch(`${API_ROOT}/models?limit=1`, {
            headers: { Authorization: `Bearer ${apiKey}` },
        })
    } catch {
        return {
            ok: false,
            message: 'Could not reach ImagineArt. Check your connection and try again.',
        }
    }

    if (response.ok) {
        return { ok: true }
    }

    if (response.status === 401 || response.status === 403) {
        return {
            ok: false,
            message: 'ImagineArt rejected this key. Paste the full key from the platform.',
        }
    }

    return { ok: false, message: `ImagineArt returned an unexpected error (${response.status}).` }
}
