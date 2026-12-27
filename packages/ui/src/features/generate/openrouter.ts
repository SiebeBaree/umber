import { FLUX_2_SIZE, GPT_IMAGE_2_SIZE, pixelSize, type SizeRule } from '../create/catalog'
import { decodeBase64Blob, encodeDataUri } from './base64'
import { GenerationError, moderationError, nothingToFollowError } from './errors'
import {
    isAboutContent,
    openRouterError,
    openRouterHeaders,
    postOpenRouter,
    reportCharge,
    type OpenRouterUsage,
} from './openrouter-api'
import type { EngineRequest } from './request'
import { awaitJob, fanOut, readJson, submitOrResume } from './shared'

/**
 * Images and video through OpenRouter. One key and one body reach most makers,
 * and `listingId` names the model. An image comes back in the answer itself. A
 * video is a job with its own address to ask at.
 */

type Fields = Readonly<Record<string, unknown>>

function listingOf(request: EngineRequest): string {
    if (request.listingId === undefined) {
        throw new GenerationError('OpenRouter does not have this model. Pick another one.')
    }

    return request.listingId
}

/** The models that draw exact pixels, sized the way their own maker's key sizes them. */
const EXACT_SIZES: readonly (readonly [prefix: string, rule: SizeRule])[] = [
    ['openai/', GPT_IMAGE_2_SIZE],
    ['black-forest-labs/flux.2-', FLUX_2_SIZE],
]

/** The models with one size, which may refuse a run that asks for another. */
const ONE_SIZE = /^(?:microsoft|recraft)\/|^meta\/muse-image$|^google\/gemini-2\.5-flash-image$/u

function imageSize(listing: string, { ratio, resolution }: EngineRequest): Fields {
    const exact = EXACT_SIZES.find(([prefix]) => listing.startsWith(prefix))

    if (exact !== undefined) {
        const { height, width } = pixelSize(ratio, resolution, exact[1])

        return { size: `${width}x${height}` }
    }

    return ONE_SIZE.test(listing) ? { aspect_ratio: ratio } : { aspect_ratio: ratio, resolution }
}

/** FLUX 3.1 is two models in Umber and one with a quality switch on OpenRouter. */
function qualityOf(listing: string, { modelId, quality }: EngineRequest): Fields {
    if (/^black-forest-labs\/flux-3-1-(?:image|video)$/u.test(listing)) {
        return { quality: modelId.endsWith('-fast') ? 'low' : 'high' }
    }

    return quality === '' ? {} : { quality }
}

async function imageUrl(file: File): Promise<Fields> {
    return { type: 'image_url', image_url: { url: await encodeDataUri(file) } }
}

/** Under Sourceful's 4.5 MB request cap, with room left for the prompt and fields. */
const MAX_SOURCEFUL_BYTES = 4_400_000

/** Base64 grows every file by a third, so one large photo can be too much for Sourceful. */
function checkBodySize(listing: string, { references }: EngineRequest): void {
    const encodedBytes = references.reduce((total, { size }) => total + (size * 4) / 3, 0)

    if (listing.startsWith('sourceful/') && encodedBytes > MAX_SOURCEFUL_BYTES) {
        throw new GenerationError(
            'These pictures are too large for Riverflow, which takes 4.5 MB at once. Use fewer or smaller ones.',
        )
    }
}

async function referencesOf({ references }: EngineRequest): Promise<Fields> {
    return references.length === 0
        ? {}
        : { input_references: await Promise.all(references.map((file) => imageUrl(file))) }
}

interface OpenRouterImages extends OpenRouterUsage {
    readonly data?: readonly { readonly b64_json?: string; readonly media_type?: string }[]
}

/** One image per request, because many of the models never make more. */
async function generateOneImage(request: EngineRequest): Promise<Blob> {
    const listing = listingOf(request)
    checkBodySize(listing, request)
    const body = (await postOpenRouter(request, 'images', {
        model: listing,
        prompt: request.prompt,
        ...imageSize(listing, request),
        ...qualityOf(listing, request),
        ...(await referencesOf(request)),
    })) as OpenRouterImages | null
    reportCharge(request, body)

    const image = body?.data?.find(({ b64_json: b64 }) => typeof b64 === 'string' && b64 !== '')

    if (image?.b64_json === undefined) {
        throw new GenerationError('OpenRouter returned no picture for this prompt.')
    }

    return decodeBase64Blob(image.b64_json, image.media_type ?? 'image/png')
}

export function generateOpenRouterImages(request: EngineRequest): Promise<Blob[]> {
    return fanOut(request, generateOneImage)
}

async function framesOf({ firstFrame, lastFrame }: EngineRequest): Promise<Fields> {
    const frames = [
        ...(firstFrame === undefined
            ? []
            : [{ ...(await imageUrl(firstFrame)), frame_type: 'first_frame' }]),
        ...(lastFrame === undefined
            ? []
            : [{ ...(await imageUrl(lastFrame)), frame_type: 'last_frame' }]),
    ]

    return frames.length === 0 ? {} : { frame_images: frames }
}

interface OpenRouterVideo extends OpenRouterUsage {
    /** Where to ask about the job. It is on the region that took the job, so it is used as it came. */
    readonly polling_url?: string
    readonly status?: string
    /** Where the finished clip is. Despite the name it wants the key. */
    readonly unsigned_urls?: readonly string[]
    readonly error?: string
}

/** Starts a clip and returns the address to ask about it at. */
async function startVideo(request: EngineRequest): Promise<string> {
    const framed = request.firstFrame !== undefined || request.lastFrame !== undefined

    // Given both, OpenRouter drops the references without a word.
    if (framed && request.references.length > 0) {
        throw new GenerationError(
            'OpenRouter takes frames or reference pictures, not both. Remove one or the other.',
        )
    }

    const listing = listingOf(request)

    if (
        listing === 'tbc/mischief-2' &&
        request.lastFrame !== undefined &&
        request.firstFrame === undefined
    ) {
        throw new GenerationError(
            'mischief 2 takes a last frame only with a first frame. Add a first frame or remove the last one.',
        )
    }

    const job = (await postOpenRouter(request, 'videos', {
        model: listing,
        prompt: request.prompt,
        duration: request.durationSeconds,
        resolution: request.resolution,
        aspect_ratio: request.ratio,
        ...qualityOf(listing, request),
        ...(await framesOf(request)),
        ...(await referencesOf(request)),
    })) as OpenRouterVideo | null

    if (typeof job?.polling_url !== 'string' || job.polling_url === '') {
        throw nothingToFollowError('OpenRouter')
    }

    return job.polling_url
}

/** One answer about a job: the finished one, or null while it renders. */
async function readVideo(response: Response): Promise<OpenRouterVideo | null> {
    if (!response.ok) {
        throw await openRouterError(response)
    }

    const job = (await readJson(response)) as OpenRouterVideo | null

    if (job?.status === 'failed' || job?.status === 'cancelled' || job?.status === 'expired') {
        throw isAboutContent(job.error ?? '')
            ? moderationError('OpenRouter')
            : new GenerationError('OpenRouter could not finish this video. Try again.')
    }

    return job?.status === 'completed' ? job : null
}

export async function generateOpenRouterVideo(request: EngineRequest): Promise<Blob[]> {
    const pollingUrl = await submitOrResume(request, () => startVideo(request))
    const watch = {
        provider: 'OpenRouter',
        headers: openRouterHeaders(request),
        intervalMs: 10_000,
        minutes: 30,
    }
    const job = await awaitJob({ ...watch, url: pollingUrl, read: readVideo })
    reportCharge(request, job)
    const url = job.unsigned_urls?.[0]

    if (typeof url !== 'string' || url === '') {
        throw new GenerationError('OpenRouter finished the run but returned no video.')
    }

    // A finished clip can still take a few seconds to become downloadable, so
    // this waits the way the job does. Until then the address answers 404 or 409,
    // and once the clip is deleted 410.
    const clip = await awaitJob({
        ...watch,
        url,
        minutes: 2,
        mayComeLater: true,
        read: async (response) => {
            if (!response.ok) {
                throw await openRouterError(response)
            }

            return response.blob()
        },
    })

    return [clip.type === '' ? new Blob([clip], { type: 'video/mp4' }) : clip]
}
