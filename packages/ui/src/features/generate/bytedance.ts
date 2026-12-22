import { httpFetch } from '../../lib/http'
import { GenerationError, offlineError, unexpectedError } from './errors'
import type { EngineRequest } from './request'
import { seedreamSize } from './seedream-sizes'
import { decodeBase64Blob, encodeDataUri, fanOut, fetchBinary, poll, readJson } from './shared'

/**
 * ByteDance's BytePlus ModelArk: Seedream images synchronously, Seedance
 * video as a polled content-generation task. Image watermarks are on by
 * default on this API, so that path turns them off explicitly.
 */

const API_ROOT = 'https://ark.ap-southeast.bytepluses.com/api/v3'

/** Under BytePlus's 64 MB request cap, with room left for the prompt and fields. */
const MAX_IMAGE_BODY_BYTES = 63 * 1024 * 1024

/**
 * ModelArk addresses models by dated id, with no unversioned alias. The
 * `dreamina-` prefix is real and belongs to the Seedance 2.x line only.
 */
const WIRE_MODEL_IDS: Readonly<Record<string, string>> = {
    'seedream-5-5': 'dola-seedream-5-5-261028',
    'seedream-5-flash': 'dola-seedream-5-0-flash-260915',
    'seedance-2-0-fast': 'dreamina-seedance-2-0-fast-260128',
    'seedance-2-0-mini': 'dreamina-seedance-2-0-mini-260615',
    'seedream-5-pro': 'dola-seedream-5-0-pro-260628',
    'seedream-5-lite': 'seedream-5-0-lite-260128',
    'seedream-4-5': 'seedream-4-5-251128',
    'seedream-4': 'seedream-4-0-250828',
    'seedance-2-6': 'dreamina-seedance-2-6-261215',
    'seedance-2-6-flash': 'dreamina-seedance-2-6-flash-261215',
    'seedance-2-5-flash': 'dreamina-seedance-2-5-flash-261115',
    'seedance-2-5': 'dreamina-seedance-2-5-260628',
    'seedance-2-0': 'dreamina-seedance-2-0-260128',
    'seedance-1-pro': 'seedance-1-0-pro-250528',
}

function headersOf(request: EngineRequest): Readonly<Record<string, string>> {
    return { Authorization: `Bearer ${request.credentials['apiKey'] ?? ''}` }
}

function toGenerationError(response: Response): GenerationError {
    if (response.status === 401 || response.status === 403) {
        return new GenerationError('ByteDance rejected the API key. Check it in Settings.')
    }

    if (response.status === 429) {
        return new GenerationError(
            'ByteDance is rate limiting this key. Give it a moment and try again.',
        )
    }

    return unexpectedError('ByteDance', response.status)
}

interface SeedreamResponse {
    readonly data?: readonly { readonly b64_json?: string; readonly url?: string }[]
}

/** One image per call, so a multi-image run is parallel calls. */
async function generateOneImage(request: EngineRequest): Promise<Blob> {
    // Lite caps references plus outputs at 15; everything else stops at 10.
    const referenceCap = request.modelId === 'seedream-5-lite' ? 14 : 10
    const references = await Promise.all(
        request.references.slice(0, referenceCap).map((file) => encodeDataUri(file)),
    )

    let response: Response

    try {
        response = await httpFetch(`${API_ROOT}/images/generations`, {
            headers: headersOf(request),
            json: {
                model: WIRE_MODEL_IDS[request.modelId] ?? request.modelId,
                prompt: request.prompt,
                size: seedreamSize(request.modelId, request.ratio, request.resolution),
                response_format: 'b64_json',
                watermark: false,
                // 5.5 has no batch mode at all, so it gets no batch switch.
                ...(request.modelId === 'seedream-5-5'
                    ? {}
                    : { sequential_image_generation: 'disabled' }),
                ...(references.length === 0
                    ? {}
                    : { image: references.length === 1 ? references[0] : references }),
            },
        })
    } catch {
        throw offlineError('ByteDance')
    }

    if (!response.ok) {
        throw toGenerationError(response)
    }

    const body = (await readJson(response)) as SeedreamResponse | null
    const b64 = body?.data?.find(
        (entry) => typeof entry.b64_json === 'string' && entry.b64_json !== '',
    )?.b64_json

    if (b64 === undefined) {
        throw new GenerationError('ByteDance returned no image for this prompt.')
    }

    // Seedream 4.x renders JPEG and takes no `output_format`; 5.5 defaults to PNG.
    return decodeBase64Blob(b64, request.modelId === 'seedream-5-5' ? 'image/png' : 'image/jpeg')
}

export function generateBytedanceImages(request: EngineRequest): Promise<Blob[]> {
    return fanOut(request, () => generateOneImage(request))
}

const REFERENCE_CAPS: Readonly<Record<string, number>> = {
    'seedance-2-6': 30,
    'seedance-2-6-flash': 10,
    'seedance-2-5': 30,
    'seedance-2-5-flash': 10,
}

/** The 2.5 generation and later: native audio, and frames or references but not both. */
const OMNI_SEEDANCE: ReadonlySet<string> = new Set([
    'seedance-2-6',
    'seedance-2-6-flash',
    'seedance-2-5',
    'seedance-2-5-flash',
])

interface SeedanceTask {
    readonly id?: string
    readonly status?: string
    readonly content?: { readonly video_url?: string }
    readonly error?: { readonly message?: string }
}

/**
 * The Seedance content list: the prompt, then every still through the same
 * entry shape, told apart by role — the frames by name, everything else as
 * reference images (which only Seedance 2.0 declares).
 */
async function seedanceContent(request: EngineRequest): Promise<Record<string, unknown>[]> {
    const framed = request.firstFrame !== undefined || request.lastFrame !== undefined

    if (request.lastFrame !== undefined && request.firstFrame === undefined) {
        throw new GenerationError(
            'Seedance renders towards an end frame only from a start frame. Add one, or remove the end frame.',
        )
    }

    // 2.5 and 2.6 treat frames and references as separate modes they will not mix.
    if (OMNI_SEEDANCE.has(request.modelId) && framed && request.references.length > 0) {
        throw new GenerationError(
            'Seedance 2.5 and 2.6 take either frames or reference images, not both. Remove one or the other.',
        )
    }

    const content: Record<string, unknown>[] = [{ type: 'text', text: request.prompt }]

    // Seedance 2.5 and 2.6 raised the reference-image ceiling from 9 to 30; Flash takes 10.
    const referenceCap = REFERENCE_CAPS[request.modelId] ?? 9
    const stills: readonly (readonly [File | undefined, string])[] = [
        [request.firstFrame, 'first_frame'],
        [request.lastFrame, 'last_frame'],
        ...request.references
            .slice(0, referenceCap)
            .map((file) => [file, 'reference_image'] as const),
    ]

    // Base64 grows every file by a third, so thirty large stills can overflow the body.
    const encodedBytes = stills.reduce((total, [file]) => total + ((file?.size ?? 0) * 4) / 3, 0)

    if (encodedBytes > MAX_IMAGE_BODY_BYTES) {
        throw new GenerationError(
            'These images are too large for ByteDance, which takes 64 MB per request. Use fewer or smaller images.',
        )
    }

    for (const [file, role] of stills) {
        if (file !== undefined) {
            content.push({
                type: 'image_url',
                image_url: { url: await encodeDataUri(file) },
                role,
            })
        }
    }

    return content
}

/** Starts the Seedance content-generation task and returns its id. */
async function createSeedanceTask(request: EngineRequest): Promise<string> {
    const content = await seedanceContent(request)

    let created: Response

    try {
        created = await httpFetch(`${API_ROOT}/contents/generations/tasks`, {
            headers: headersOf(request),
            json: {
                model: WIRE_MODEL_IDS[request.modelId] ?? request.modelId,
                content,
                resolution: request.resolution.toLowerCase(),
                // Animating a still only accepts `adaptive`, which is also the
                // one value that will not centre-crop the given frames.
                ratio:
                    request.firstFrame === undefined && request.lastFrame === undefined
                        ? request.ratio
                        : 'adaptive',
                duration: request.durationSeconds,
                watermark: false,
                // 2.5 and 2.6 render native audio; saying so keeps the bill honest.
                ...(OMNI_SEEDANCE.has(request.modelId) ? { generate_audio: true } : {}),
            },
        })
    } catch {
        throw offlineError('ByteDance')
    }

    if (!created.ok) {
        throw toGenerationError(created)
    }

    const task = (await readJson(created)) as SeedanceTask | null

    if (typeof task?.id !== 'string' || task.id === '') {
        throw new GenerationError('ByteDance accepted the run but returned no task to follow.')
    }

    return task.id
}

export async function generateBytedanceVideo(request: EngineRequest): Promise<Blob[]> {
    const taskId = await createSeedanceTask(request)

    const finished = await poll({
        intervalMs: 10_000,
        timeoutMs: 15 * 60_000,
        timeoutMessage: 'ByteDance is still rendering after 15 minutes. Try again.',
        check: async () => {
            const response = await httpFetch(`${API_ROOT}/contents/generations/tasks/${taskId}`, {
                headers: headersOf(request),
            })

            if (!response.ok) {
                throw toGenerationError(response)
            }

            const state = (await readJson(response)) as SeedanceTask | null

            if (state?.status === 'succeeded') {
                return state
            }

            if (
                state?.status === 'failed' ||
                state?.status === 'cancelled' ||
                state?.status === 'expired'
            ) {
                throw new GenerationError(
                    state.error?.message ?? 'ByteDance could not finish this video.',
                )
            }

            return null
        },
    })

    const url = finished.content?.video_url

    if (typeof url !== 'string' || url === '') {
        throw new GenerationError('ByteDance finished the run but returned no video.')
    }

    return [await fetchBinary('ByteDance', url, 'video/mp4')]
}
