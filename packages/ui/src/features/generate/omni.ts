import { GenerationError, moderationError } from './errors'
import {
    googleHeaders,
    googleKeyOf,
    googleQuotaError,
    googleUrl,
    postGoogle,
    toGoogleError,
} from './google-api'
import type { EngineRequest } from './request'
import {
    awaitJob,
    decodeBase64Blob,
    encodeBase64,
    fetchBinary,
    readJson,
    submitOrResume,
} from './shared'

/**
 * Gemini Omni Flash, Google's video model. The clip renders in the background
 * on the Interactions API, is asked about by id, and may need one more short
 * wait before its file can be downloaded.
 *
 * Google deprecated the old `<FIRST_FRAME>` and `<IMAGE_REF_N>` prompt tags,
 * so the prompt names each attached image's role in plain words instead.
 */

const OMNI_WIRE_MODEL_ID = 'gemini-omni-1.2-flash'

interface InteractionContent {
    readonly type?: string
    readonly mime_type?: string
    readonly uri?: string
    readonly data?: string
}

interface InteractionResponse {
    readonly id?: string
    readonly status?: string
    readonly steps?: readonly { readonly type?: string; readonly content?: InteractionContent[] }[]
    readonly errors?: readonly unknown[]
}

interface OmniFile {
    readonly state?: string
}

/** Which image is which, in the plain words Omni reads instead of tags. */
function imageRoles(firstFrame: boolean, references: number): string {
    const first = firstFrame ? 2 : 1
    const last = first + references - 1

    return [
        firstFrame ? 'Use image 1 as the first frame.' : '',
        references === 1 ? `Use image ${first} as a reference.` : '',
        references > 1 ? `Use images ${first} to ${last} as references.` : '',
    ]
        .filter((sentence) => sentence !== '')
        .join(' ')
}

/** The input array: every still inline, then the prompt with their roles. */
async function omniInput(request: EngineRequest): Promise<unknown> {
    const { firstFrame } = request
    const references = request.references.slice(0, 6)
    const stills = [...(firstFrame === undefined ? [] : [firstFrame]), ...references]

    if (stills.length === 0) {
        return request.prompt
    }

    const images = await Promise.all(
        stills.map(async (file) => ({
            type: 'image',
            data: await encodeBase64(file),
            mime_type: file.type === '' ? 'image/png' : file.type,
        })),
    )

    const roles = imageRoles(firstFrame !== undefined, references.length)

    return [...images, { type: 'text', text: `${request.prompt}\n\n${roles}` }]
}

/** The finished clip's part, wherever the interaction put it. */
function videoContentOf(body: InteractionResponse): InteractionContent | undefined {
    for (const step of body.steps ?? []) {
        const video = step.content?.find((part) => part.type === 'video')

        if (video !== undefined) {
            return video
        }
    }

    return undefined
}

/** Starts the clip in the background and returns the id to ask about it with. */
async function startOmni(request: EngineRequest): Promise<string> {
    const body = (await postGoogle(request, 'interactions', {
        model: OMNI_WIRE_MODEL_ID,
        background: true,
        input: await omniInput(request),
        // Clips are often over the 4MB that fits in an answer, so always ask
        // for a file.
        response_format: {
            type: 'video',
            aspect_ratio: request.ratio,
            resolution: request.resolution.toLowerCase(),
            duration: `${request.durationSeconds}s`,
            delivery: 'uri',
        },
    })) as InteractionResponse | null

    if (typeof body?.id !== 'string' || body.id === '') {
        throw new GenerationError('Google accepted the run but returned nothing to follow.')
    }

    return body.id
}

/** Google checks quota and content only once a background run is going, so both land here. */
function toFailure({ errors }: InteractionResponse): GenerationError {
    const detail = JSON.stringify(errors ?? [])

    if (/RESOURCE_EXHAUSTED|quota|rate_limit/iu.test(detail)) {
        return googleQuotaError(detail, 'video')
    }

    return /safety|prohibited|blocked|recitation/iu.test(detail)
        ? moderationError('Google')
        : new GenerationError('Google could not finish this video. Try again.')
}

const FAILED_STATES: ReadonlySet<string | undefined> = new Set([
    'failed',
    'cancelled',
    'incomplete',
    'requires_action',
    'budget_exceeded',
])

/** One answer about the clip: the finished run, or null while it renders. */
async function readInteraction(response: Response): Promise<InteractionResponse | null> {
    if (!response.ok) {
        throw await toGoogleError(response, 'video')
    }

    const body = (await readJson(response)) as InteractionResponse | null

    if (body !== null && FAILED_STATES.has(body.status)) {
        throw toFailure(body)
    }

    return body?.status === 'completed' ? body : null
}

/** One answer about the file: Google may still be preparing it when the clip is done. */
async function readFile(response: Response): Promise<OmniFile | null> {
    if (!response.ok) {
        throw await toGoogleError(response, 'video')
    }

    const file = (await readJson(response)) as OmniFile | null

    if (file?.state === 'FAILED') {
        throw new GenerationError('Google could not finish this video. Try again.')
    }

    return file?.state === 'ACTIVE' ? file : null
}

async function downloadOmni(request: EngineRequest, uri: string): Promise<Blob> {
    const file = /\/files\/([^:?]+)/u.exec(uri)?.[1]

    if (file !== undefined) {
        await awaitJob({
            provider: 'Google',
            url: googleUrl(`files/${file}`),
            headers: googleHeaders(googleKeyOf(request)),
            intervalMs: 5000,
            minutes: 5,
            read: readFile,
        })
    }

    // The download endpoint wants the key again; queries survive redirects
    // where headers may not.
    const separator = uri.includes('?') ? '&' : '?'

    return fetchBinary('Google', `${uri}${separator}key=${googleKeyOf(request)}`, 'video/mp4')
}

export async function generateOmniVideo(request: EngineRequest): Promise<Blob[]> {
    const id = await submitOrResume(request, () => startOmni(request))
    const video = videoContentOf(
        await awaitJob({
            provider: 'Google',
            url: googleUrl(`interactions/${id}`),
            headers: googleHeaders(googleKeyOf(request)),
            intervalMs: 5000,
            minutes: 15,
            read: readInteraction,
        }),
    )

    if (video?.data !== undefined && video.data !== '') {
        return [decodeBase64Blob(video.data, video.mime_type ?? 'video/mp4')]
    }

    if (video?.uri === undefined || video.uri === '') {
        throw new GenerationError('Google finished the run but returned no video.')
    }

    return [await downloadOmni(request, video.uri)]
}
