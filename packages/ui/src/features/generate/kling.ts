import { httpFetch } from '../../lib/http'
import { AccessError, GenerationError, nothingToFollowError, offlineError } from './errors'
import type { EngineRequest } from './request'
import {
    awaitJob,
    downloadAll,
    encodeBase64,
    fetchBinary,
    readJson,
    submitOrResume,
} from './shared'

/**
 * The Kling open platform (international endpoint), spanning two API
 * generations. Legacy models live under `/v1` and answer to either a console
 * API key or a short-lived JWT built from the old access/secret key pair;
 * Kling 3.0 and newer live on the API 2.0 endpoints, which take the API key only.
 * Everything answers in the same `{code, message, data}` envelope.
 */

const DOMAIN = 'https://api-singapore.klingai.com'
const API_ROOT = `${DOMAIN}/v1`

const WIRE_MODEL_IDS: Readonly<Record<string, string>> = {
    'kling-2-6': 'kling-v2-6',
    'kling-2-5-turbo': 'kling-v2-5-turbo',
    'kling-image-2-1': 'kling-v2-1',
    'kling-image-3': 'kling-v3',
    'kling-image-3-omni': 'kling-v3-omni',
}

function base64Url(bytes: Uint8Array): string {
    let binary = ''
    for (const byte of bytes) {
        binary += String.fromCodePoint(byte)
    }

    return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/u, '')
}

/** The signed token Kling wants: HS256 over `{iss, exp, nbf}`, 30 min long. */
async function klingToken(accessKey: string, secretKey: string): Promise<string> {
    const encoder = new TextEncoder()
    const encode = (value: unknown) => base64Url(encoder.encode(JSON.stringify(value)))

    const now = Math.floor(Date.now() / 1000)
    const signable = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({
        iss: accessKey,
        exp: now + 1800,
        nbf: now - 5,
    })}`

    const key = await crypto.subtle.importKey(
        'raw',
        encoder.encode(secretKey),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign'],
    )
    const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(signable))

    return `${signable}.${base64Url(new Uint8Array(signature))}`
}

async function headersOf(request: EngineRequest): Promise<Readonly<Record<string, string>>> {
    // New connections store a console API key, which every model accepts;
    // key pairs from before API 2.0 still sign a JWT for the legacy models.
    const apiKey = request.credentials['apiKey'] ?? ''

    if (apiKey !== '') {
        return { Authorization: `Bearer ${apiKey}` }
    }

    const token = await klingToken(
        request.credentials['accessKey'] ?? '',
        request.credentials['secretKey'] ?? '',
    )

    return { Authorization: `Bearer ${token}` }
}

interface KlingEnvelope<T> {
    readonly code?: number
    readonly message?: string
    readonly data?: T | null
}

interface KlingTask {
    readonly task_id?: string
    readonly task_status?: string
    readonly task_status_msg?: string
    readonly task_result?: {
        readonly videos?: readonly { readonly url?: string }[]
        readonly images?: readonly { readonly url?: string }[]
    }
}

async function unwrap<T>(response: Response, providerAction: string): Promise<T> {
    if (response.status === 401) {
        throw new AccessError('Kling rejected the key pair. Check both keys in Settings.')
    }

    const body = (await readJson(response)) as KlingEnvelope<T> | null

    if (!response.ok || (body !== null && body.code !== 0)) {
        throw new GenerationError(`Kling could not ${providerAction}. Try again.`)
    }

    const data = body?.data ?? null

    if (data === null) {
        throw nothingToFollowError('Kling')
    }

    return data
}

/** One answer about a task: the finished one, or null while it renders. */
async function readTask(response: Response): Promise<KlingTask | null> {
    const task = await unwrap<KlingTask>(response, 'report the run')

    if (task.task_status === 'failed') {
        throw new GenerationError(
            task.task_status_msg === undefined || task.task_status_msg === ''
                ? 'Kling could not finish this run.'
                : `Kling: ${task.task_status_msg}`,
        )
    }

    return task.task_status === 'succeed' ? task : null
}

/** A task can only be asked about on the path that took it, so `path` is both. */
function awaitTask(request: EngineRequest, path: string, minutes: number): Promise<KlingTask> {
    return awaitJob({
        provider: 'Kling',
        url: `${API_ROOT}/${path}`,
        headers: () => headersOf(request),
        intervalMs: 5000,
        minutes,
        read: readTask,
    })
}

/** Hands a run in and returns the path to ask about it on. */
async function createTask(
    request: EngineRequest,
    endpoint: string,
    json: Record<string, unknown>,
): Promise<string> {
    let created: Response

    try {
        created = await httpFetch(`${API_ROOT}/${endpoint}`, {
            headers: await headersOf(request),
            json,
        })
    } catch (error: unknown) {
        throw offlineError('Kling', error)
    }

    const job = await unwrap<KlingTask>(created, 'start the run')

    if (typeof job.task_id !== 'string' || job.task_id === '') {
        throw nothingToFollowError('Kling')
    }

    return `${endpoint}/${job.task_id}`
}

/** Starts a legacy video. */
async function createVideoTask(request: EngineRequest): Promise<string> {
    const { firstFrame, lastFrame } = request
    const grounded = firstFrame !== undefined || lastFrame !== undefined

    // Kling still frames output tiers as modes (pro is its 1080p tier), and
    // wants frames as raw base64, without the data: prefix. `image` is the
    // opening frame, `image_tail` the closing one; either alone is valid.
    return createTask(request, grounded ? 'videos/image2video' : 'videos/text2video', {
        model_name: WIRE_MODEL_IDS[request.modelId] ?? request.modelId,
        prompt: request.prompt,
        mode: request.resolution === '1080p' ? 'pro' : 'std',
        duration: String(request.durationSeconds),
        ...(grounded ? {} : { aspect_ratio: request.ratio }),
        ...(firstFrame === undefined ? {} : { image: await encodeBase64(firstFrame) }),
        ...(lastFrame === undefined ? {} : { image_tail: await encodeBase64(lastFrame) }),
    })
}

/** Legacy `/v1` video generation; the API 2.0 module picks it for the older models. */
export async function generateKlingLegacyVideo(request: EngineRequest): Promise<Blob[]> {
    const path = await submitOrResume(request, () => createVideoTask(request))
    const finished = await awaitTask(request, path, 15)
    const url = finished.task_result?.videos?.[0]?.url

    if (typeof url !== 'string' || url === '') {
        throw new GenerationError('Kling finished the run but returned no video.')
    }

    return [await fetchBinary('Kling', url, 'video/mp4')]
}

async function klingImageInputs(request: EngineRequest): Promise<Record<string, unknown>> {
    const reference = request.references[0]
    const omni = request.modelId === 'kling-image-3-omni'
    return omni
        ? {
              image_list: await Promise.all(
                  request.references.map(async (file) => ({ image: await encodeBase64(file) })),
              ),
          }
        : reference === undefined
          ? {}
          : {
                image: await encodeBase64(reference),
                ...(request.modelId === 'kling-image-3' ? {} : { image_reference: 'subject' }),
            }
}

/** Legacy `/v1` image generation; the API 2.0 module dispatches to it. */
export async function generateKlingLegacyImages(request: EngineRequest): Promise<Blob[]> {
    const endpoint =
        request.modelId === 'kling-image-3-omni' ? 'images/omni-image' : 'images/generations'
    const path = await createTask(request, endpoint, {
        model_name: WIRE_MODEL_IDS[request.modelId] ?? request.modelId,
        prompt: request.prompt,
        n: request.count,
        resolution: request.resolution.toLowerCase(),
        aspect_ratio: request.ratio,
        ...(await klingImageInputs(request)),
    })
    request.onAccepted?.()
    const finished = await awaitTask(request, path, 5)
    const urls = (finished.task_result?.images ?? [])
        .map((image) => image.url)
        .filter((url): url is string => typeof url === 'string' && url !== '')

    if (urls.length === 0) {
        throw new GenerationError('Kling finished the run but returned no images.')
    }

    return downloadAll(request, 'Kling', urls, 'image/png')
}

/** Shared with the Kling 3.0-and-newer module, which speaks API 2.0 with the same key. */
export { DOMAIN as KLING_DOMAIN, headersOf as klingHeadersOf, unwrap as unwrapKling }
