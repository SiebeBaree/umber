import { httpFetch, type HttpFetchInit } from '../../lib/http'
import { REMOVE_BACKGROUND, UPSCALE } from '../create/catalog'
import { decodeBase64Blob } from './base64'
import { GenerationError, moderationError, offlineError, unexpectedError } from './errors'
import type { KeyVerification } from './openai'
import type { EngineRequest } from './request'
import { nearestSize, readJson } from './shared'

/**
 * The Recraft API: OpenAI-shaped synchronous generation. Results are asked
 * for as base64 so nothing depends on Recraft's 24-hour storage window.
 */

const API_ROOT = 'https://external.api.recraft.ai/v1'

const WIRE_MODEL_IDS: Readonly<Record<string, string>> = {
    'recraft-v4-1-pro': 'recraftv4_1_pro',
    'recraft-v4-1': 'recraftv4_1',
    'recraft-v4-1-flash': 'recraftv4_1_flash',
    'recraft-v4-1-flash-v2': 'recraftv4_1_flash_v2',
    'recraft-v3': 'recraftv3',
}

/** The fixed size lists per model family, matched to the nearest ratio. */
const V4_SIZES: readonly string[] = [
    '1024x1024',
    '1536x768',
    '768x1536',
    '1280x832',
    '832x1280',
    '1216x896',
    '896x1216',
    '1344x768',
    '768x1344',
]

const V3_SIZES: readonly string[] = [
    '1024x1024',
    '2048x1024',
    '1024x2048',
    '1536x1024',
    '1024x1536',
    '1365x1024',
    '1024x1365',
    '1820x1024',
    '1024x1820',
]

/** Recraft counts in units of a tenth of a cent. */
const USD_PER_UNIT = 0.001

interface RecraftImage {
    readonly b64_json?: string
}

interface RecraftResponse {
    readonly data?: readonly RecraftImage[]
    /** The tools answer with one picture instead of a list. */
    readonly image?: RecraftImage
    /** What the request cost, in units. */
    readonly credits?: number
}

/** Catalog id of a tool to the endpoint that runs it. */
const TOOL_PATHS: Readonly<Record<string, string>> = {
    [UPSCALE.id]: 'crispUpscale',
    [REMOVE_BACKGROUND.id]: 'removeBackground',
}

const MAX_TOOL_BYTES = 20 * 1024 * 1024

function wrongSizeError(): GenerationError {
    return new GenerationError(
        'Recraft cannot work on a picture of this size. It takes 256 to 4096 pixels a side, up to 16 megapixels and 20 MB.',
    )
}

/** Recraft tells its refusals apart by code, most of them on the same 400. */
async function toGenerationError(response: Response, modelId: string): Promise<GenerationError> {
    const body = (await readJson(response)) as { readonly code?: string } | null

    if (response.status === 401) {
        return new GenerationError('Recraft rejected the API key. Check it in Settings.')
    }

    if (response.status === 429) {
        return new GenerationError(
            'Recraft is getting too many requests from this key. Wait a minute and try again.',
        )
    }

    if (body?.code === 'not_enough_credits') {
        return new GenerationError(
            'Your Recraft account is out of API units. Buy more in your Recraft profile and try again.',
        )
    }

    if (body?.code === 'prompt_is_improper') {
        return moderationError('Recraft')
    }

    // A tool sends nothing but the picture, so the picture is what was wrong.
    if (response.status === 400 && Object.hasOwn(TOOL_PATHS, modelId)) {
        return wrongSizeError()
    }

    return unexpectedError('Recraft', response.status)
}

/** Sends one request, reports what it cost and returns every picture in the answer. */
async function callRecraft(
    request: EngineRequest,
    path: string,
    body: Pick<HttpFetchInit, 'form' | 'json'>,
): Promise<Blob[]> {
    let response: Response

    try {
        response = await httpFetch(`${API_ROOT}/images/${path}`, {
            headers: { Authorization: `Bearer ${request.credentials['apiKey'] ?? ''}` },
            ...body,
        })
    } catch (error: unknown) {
        throw offlineError('Recraft', error)
    }

    if (!response.ok) {
        throw await toGenerationError(response, request.modelId)
    }

    const answer = (await readJson(response)) as RecraftResponse | null

    if (typeof answer?.credits === 'number') {
        request.onCharged?.(answer.credits * USD_PER_UNIT)
    }

    return [...(answer?.data ?? []), ...(answer?.image === undefined ? [] : [answer.image])]
        .map((entry) => entry.b64_json)
        .filter((b64): b64 is string => typeof b64 === 'string' && b64 !== '')
        .map((b64) => decodeBase64Blob(b64, 'image/png'))
}

/** The one picture a tool works on, as the upload Recraft wants. */
function toolForm({ references: [picture] }: EngineRequest): FormData {
    if (picture === undefined) {
        throw new GenerationError('There is no picture to work on. Pick one and try again.')
    }

    if (picture.size > MAX_TOOL_BYTES) {
        throw wrongSizeError()
    }

    const form = new FormData()
    form.set('file', picture)
    form.set('response_format', 'b64_json')
    form.set('image_format', 'png')

    return form
}

function drawingBody(request: EngineRequest): Readonly<Record<string, unknown>> {
    if (request.references.length > 0) {
        throw new GenerationError(
            'This Recraft model takes no pictures. Remove them or pick another model.',
        )
    }

    const sizes = request.modelId === 'recraft-v3' ? V3_SIZES : V4_SIZES

    return {
        prompt: request.prompt,
        model: WIRE_MODEL_IDS[request.modelId] ?? request.modelId,
        size:
            request.modelId === 'recraft-v4-1-pro'
                ? request.ratio
                : nearestSize(request.ratio, sizes),
        image_format: 'png',
        n: request.count,
        response_format: 'b64_json',
    }
}

export async function generateRecraftImages(request: EngineRequest): Promise<Blob[]> {
    const toolPath = TOOL_PATHS[request.modelId]
    const images =
        toolPath === undefined
            ? await callRecraft(request, 'generations', { json: drawingBody(request) })
            : await callRecraft(request, toolPath, { form: toolForm(request) })

    if (images.length === 0) {
        throw new GenerationError('Recraft returned no picture. Try again.')
    }

    return images
}

/** A free authenticated call: the user profile, which includes the balance. */
export async function verifyRecraftKey(apiKey: string): Promise<KeyVerification> {
    let response: Response

    try {
        response = await httpFetch(`${API_ROOT}/users/me`, {
            headers: { Authorization: `Bearer ${apiKey}` },
        })
    } catch {
        return {
            ok: false,
            message: 'Could not reach Recraft. Check your connection and try again.',
        }
    }

    if (response.ok) {
        return { ok: true }
    }

    if (response.status === 401) {
        return {
            ok: false,
            message: 'Recraft rejected this key. Paste the full key from your Recraft profile.',
        }
    }

    return { ok: false, message: `Recraft returned an unexpected error (${response.status}).` }
}
