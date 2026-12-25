import { GenerationError } from './errors'
import type { EngineRequest } from './request'
import { positionedFrames, runwayImage, type RunwayBody } from './runway-api'
import { nearestSize } from './shared'

/**
 * The models Runway resells, in Runway's words. Each maker's models take their
 * size, frames and references a little differently, and Runway refuses a field
 * it does not know, so what a model takes is written down here per model.
 */

/** Exact frames per resolution, for models that name shape and resolution in one. */
type Sizes = Readonly<Record<string, readonly string[]>>

function sizeIn(sizes: Sizes, { ratio, resolution }: EngineRequest): string {
    return nearestSize(ratio, sizes[resolution] ?? Object.values(sizes)[0] ?? [], ':')
}

type SizeFields = (request: EngineRequest) => RunwayBody

const exactly =
    (sizes: Sizes): SizeFields =>
    (request) => ({ ratio: sizeIn(sizes, request) })

/** Kling 4 and later follow the still and only want to know how sharp. */
const autoSized: SizeFields = ({ resolution }) => ({ ratio: `auto_${resolution.toLowerCase()}` })

const resolutionOnly: SizeFields = ({ resolution }) => ({ resolution: resolution.toLowerCase() })

const ratioAndResolution: SizeFields = (request) => ({
    ...resolutionOnly(request),
    ratio: request.ratio,
})

const nothing: SizeFields = () => ({})

interface VideoRules {
    /** The size of a clip drawn from words. */
    readonly fromText: SizeFields
    /** The same for a clip that starts from a still, which brings its own shape. */
    readonly fromStill: SizeFields
    readonly lastFrame: boolean
    /** Most images: references by themselves, and frames plus references together. */
    readonly images: { readonly alone: number; readonly withFrames: number }
    /** Fields every run of this model carries. */
    readonly always?: RunwayBody
}

const FRAMES_ONLY = { alone: 0, withFrames: 2 }

const KLING_3_SIZES: Sizes = {
    '720p': ['1280:720', '720:1280', '960:960'],
    '1080p': ['1920:1080', '1080:1920', '1440:1440'],
    '4K': ['3840:2160', '2160:3840', '2880:2880'],
}

/** Hailuo 3, its Highspeed and its Lite version. */
const HAILUO: VideoRules = {
    fromText: ratioAndResolution,
    fromStill: (request) => ({ ...resolutionOnly(request), ratio: 'adaptive' }),
    lastFrame: true,
    images: { alone: 9, withFrames: 2 },
}

const VIDEO_RULES: Readonly<Record<string, VideoRules>> = {
    // Without sound, as on Kling's own key. Runway asks a third less for it.
    'kling3.0': {
        fromText: exactly(KLING_3_SIZES),
        fromStill: nothing,
        lastFrame: true,
        images: FRAMES_ONLY,
        always: { audio: false },
    },
    klingO3: {
        fromText: exactly(KLING_3_SIZES),
        fromStill: nothing,
        lastFrame: true,
        images: { alone: 0, withFrames: 7 },
    },
    'kling2.5_turbo_pro': {
        fromText: exactly({
            '720p': ['1280:720', '720:720', '720:1280'],
            '1080p': ['1920:1080', '1440:1440', '1080:1920'],
        }),
        fromStill: nothing,
        lastFrame: true,
        images: FRAMES_ONLY,
    },
    kling_4: {
        fromText: exactly({
            '720p': ['1280:720', '720:1280', '940:940', '1460:624'],
            '1080p': ['1920:1080', '1080:1920', '1440:1440', '2200:940'],
            '4K': ['3840:2160', '2160:3840', '2880:2880', '4396:1884'],
        }),
        fromStill: autoSized,
        lastFrame: true,
        images: { alone: 10, withFrames: 10 },
    },
    kling_4_flash: {
        fromText: exactly({ '720p': ['1280:720', '720:1280', '960:960', '1464:628'] }),
        fromStill: autoSized,
        lastFrame: false,
        images: { alone: 10, withFrames: 10 },
    },
    kling_4_5: {
        fromText: exactly({
            '480p': ['992:432', '854:480', '752:560', '640:640', '560:752', '480:854'],
            '1080p': ['2206:946', '1920:1080', '1664:1248', '1440:1440', '1248:1664', '1080:1920'],
        }),
        fromStill: autoSized,
        lastFrame: true,
        images: FRAMES_ONLY,
    },
    hailuo3: HAILUO,
    hailuo3_highspeed: HAILUO,
    hailuo3_lite: HAILUO,
    // Takes no shape. Without a still, Runway picks one.
    h3_max: {
        fromText: resolutionOnly,
        fromStill: resolutionOnly,
        lastFrame: true,
        images: FRAMES_ONLY,
    },
    pixverse_v7: {
        fromText: ratioAndResolution,
        fromStill: resolutionOnly,
        lastFrame: false,
        images: { alone: 30, withFrames: 1 },
    },
}

/** Runway sells Kling 3.0 and 3.0 Omni as one model per resolution. */
const KLING_3 = /^(?<family>kling(?:3\.0|O3))_/u
const KLING_3_TIERS: Readonly<Record<string, string>> = {
    '720p': 'standard',
    '1080p': 'pro',
    '4K': '4k',
}

/** The rules for a listing, and the name to send for this resolution. */
function videoListing(listingId: string, resolution: string) {
    const family = KLING_3.exec(listingId)?.groups?.['family']
    const rules = VIDEO_RULES[family ?? listingId]

    if (rules === undefined) {
        throw new GenerationError('This model does not run on a Runway key yet. Pick another one.')
    }

    return {
        rules,
        model: family === undefined ? listingId : `${family}_${KLING_3_TIERS[resolution] ?? 'pro'}`,
    }
}

/** Runway answers a wrong mix of images with a bare 400, so it is explained here. */
function checkImages(
    { firstFrame, lastFrame, references }: EngineRequest,
    { images, lastFrame: takesLast }: VideoRules,
): void {
    if (lastFrame !== undefined && !takesLast) {
        throw new GenerationError('This model takes no last frame. Remove it and try again.')
    }

    if (lastFrame !== undefined && firstFrame === undefined) {
        throw new GenerationError(
            'This model takes a last frame only with a first frame. Add a first frame or remove the last one.',
        )
    }

    if (references.length === 0) {
        return
    }

    if (firstFrame === undefined && images.alone === 0) {
        throw new GenerationError(
            images.withFrames > FRAMES_ONLY.withFrames
                ? 'With a Runway key this model takes reference pictures only next to a first frame. Add one and try again.'
                : 'This model takes no reference pictures. Remove them and try again.',
        )
    }

    const frames = Number(firstFrame !== undefined) + Number(lastFrame !== undefined)
    const most = frames === 0 ? images.alone : images.withFrames

    if (frames > 0 && most <= FRAMES_ONLY.withFrames) {
        throw new GenerationError(
            'This model takes frames or reference pictures, not both. Remove one or the other.',
        )
    }

    if (frames + references.length > most) {
        throw new GenerationError(`This model takes up to ${most} pictures, frames included.`)
    }
}

export async function listedVideoBody(
    request: EngineRequest,
    listingId: string,
): Promise<RunwayBody> {
    const { model, rules } = videoListing(listingId, request.resolution)
    checkImages(request, rules)

    const frames = await positionedFrames(request)
    const references = await Promise.all(
        request.references.map(async (file) => ({ uri: await runwayImage(file) })),
    )

    return {
        model,
        promptText: request.prompt,
        duration: request.durationSeconds,
        ...(frames.length === 0
            ? rules.fromText(request)
            : { promptImage: frames, ...rules.fromStill(request) }),
        ...(references.length === 0 ? {} : { references }),
        ...rules.always,
    }
}

const IDEOGRAM_2K = [
    '2048:2048',
    '2560:1440',
    '1440:2560',
    '2304:1728',
    '1728:2304',
    '2496:1664',
    '1664:2496',
]

const IDEOGRAM_4_5_1K = [
    '1024:1024',
    '1152:864',
    '864:1152',
    '1248:832',
    '832:1248',
    '1120:896',
    '896:1120',
]
const IDEOGRAM_4_5_2K = [...IDEOGRAM_2K, '2240:1792', '1792:2240', '2880:1440', '1440:2880']

/** The exact sizes each listed image model draws. */
const IMAGE_SIZES: Readonly<Record<string, Sizes>> = {
    ideogram_4_0: { '2K': [...IDEOGRAM_2K, '3072:1280', '1280:3072'] },
    ideogram_4_5: {
        '1K': [...IDEOGRAM_4_5_1K, '1280:720', '720:1280', '1440:720', '720:1440'],
        '2K': IDEOGRAM_4_5_2K,
    },
    ideogram_4_6: {
        '2K': IDEOGRAM_4_5_2K,
        '4K': [
            '4096:4096',
            '4096:2304',
            '2304:4096',
            '4096:3072',
            '3072:4096',
            '3840:2560',
            '2560:3840',
            '3840:3072',
            '3072:3840',
            '4096:2048',
            '2048:4096',
        ],
    },
}

/** The sizes of a run with reference images, where Runway has others for that. */
const EDIT_SIZES: Readonly<Record<string, Sizes>> = {
    ideogram_4_5: {
        '1K': [...IDEOGRAM_4_5_1K, '1024:576', '576:1024', '1408:704', '704:1408'],
        '2K': IDEOGRAM_4_5_2K,
    },
}

export async function listedImageBody(
    request: EngineRequest,
    listingId: string,
): Promise<RunwayBody> {
    const edited = request.references.length > 0 ? EDIT_SIZES[listingId] : undefined
    const sizes = edited ?? IMAGE_SIZES[listingId]

    if (sizes === undefined) {
        throw new GenerationError('This model does not run on a Runway key yet. Pick another one.')
    }

    const referenceImages = await Promise.all(
        request.references.map(async (file) => ({ uri: await runwayImage(file) })),
    )

    return {
        model: listingId,
        promptText: request.prompt,
        ratio: sizeIn(sizes, request),
        ...(request.quality === '' ? {} : { quality: request.quality }),
        ...(referenceImages.length === 0 ? {} : { referenceImages }),
    }
}
