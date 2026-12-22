import type { AspectRatio } from '../create/catalog'
import { GenerationError } from './errors'
import type { EngineRequest } from './request'
import {
    collectRunwayTask,
    createRunwayTask,
    positionedFrames,
    runwayImage,
    type RunwayBody,
} from './runway-api'
import { listedImageBody, listedVideoBody } from './runway-listings'
import { fanOut, submitOrResume } from './shared'

/**
 * What runs on a Runway key: Runway's own Gen models, whose bodies are below,
 * and the ones it resells, which come with a `listingId`.
 */

const WIRE_MODEL_IDS: Readonly<Record<string, string>> = {
    'gen-4-image-turbo': 'gen4_image_turbo',
    'gen-4-image': 'gen4_image',
    'gen-4-5': 'gen4.5',
    'gen-4-turbo': 'gen4_turbo',
}

/**
 * Runway names image shapes by exact pixel pairs from a closed list, not by
 * ratio. These are the 1K-class members of that list, one per ratio the
 * catalog offers. A gap here would quietly render at 2K and bill for it.
 */
const IMAGE_RATIOS_1K: Readonly<Partial<Record<AspectRatio, string>>> = {
    '16:9': '1280:720',
    '9:16': '720:1280',
    '1:1': '720:720',
    '4:3': '960:720',
    '3:4': '720:960',
    '21:9': '1680:720',
}

const IMAGE_RATIOS_2K: Readonly<Partial<Record<AspectRatio, string>>> = {
    '16:9': '1920:1080',
    '9:16': '1080:1920',
    '1:1': '1080:1080',
    '4:3': '1440:1080',
    '3:4': '1080:1440',
    '21:9': '2112:912',
}

/** What image-to-video accepts; text-to-video is 16:9 and 9:16 only. */
const VIDEO_RATIOS: Readonly<Partial<Record<AspectRatio, string>>> = {
    '16:9': '1280:720',
    '9:16': '720:1280',
    '1:1': '960:960',
    '4:3': '1104:832',
    '3:4': '832:1104',
    '21:9': '1584:672',
}

function imageRatio(ratio: AspectRatio, resolution: string): string {
    const at1K = resolution === '1K' ? IMAGE_RATIOS_1K[ratio] : undefined

    return at1K ?? IMAGE_RATIOS_2K[ratio] ?? '1920:1080'
}

async function genImageBody(request: EngineRequest): Promise<RunwayBody> {
    const references = await Promise.all(
        // Tags are validated against `^[a-z][a-z0-9_]+$`, so they must be lower
        // case or the whole request is rejected.
        request.references.slice(0, 3).map(async (file, index) => ({
            uri: await runwayImage(file),
            tag: `ref${index + 1}`,
        })),
    )

    return {
        model: WIRE_MODEL_IDS[request.modelId] ?? request.modelId,
        promptText: request.prompt,
        ratio: imageRatio(request.ratio, request.resolution),
        ...(references.length > 0 ? { referenceImages: references } : {}),
    }
}

/** One image per task, so a multi-image run is parallel tasks. */
async function generateOneImage(request: EngineRequest): Promise<Blob> {
    const taskId = await createRunwayTask(
        request,
        'text_to_image',
        request.listingId === undefined
            ? await genImageBody(request)
            : await listedImageBody(request, request.listingId),
    )
    request.onAccepted?.()

    return collectRunwayTask(request, taskId, { minutes: 5, type: 'image/png' })
}

export function generateRunwayImages(request: EngineRequest): Promise<Blob[]> {
    return fanOut(request, () => generateOneImage(request))
}

async function genVideoBody(request: EngineRequest): Promise<RunwayBody> {
    const model = WIRE_MODEL_IDS[request.modelId] ?? request.modelId

    if (request.lastFrame !== undefined) {
        throw new GenerationError(
            'Gen-4.5 and Gen-4 Turbo take no end frame. Remove it and try again.',
        )
    }

    if (request.firstFrame !== undefined) {
        return {
            model,
            promptImage: await positionedFrames(request),
            promptText: request.prompt,
            ratio: VIDEO_RATIOS[request.ratio] ?? '1280:720',
            duration: request.durationSeconds,
        }
    }

    if (model === 'gen4_turbo') {
        throw new GenerationError(
            'Gen-4 Turbo animates a picture. Add a start frame, or switch to Gen-4.5.',
        )
    }

    if (request.ratio !== '16:9' && request.ratio !== '9:16') {
        throw new GenerationError(
            `Runway renders text-to-video in 16:9 or 9:16 only. Add a start frame for ${request.ratio}.`,
        )
    }

    return {
        model,
        promptText: request.prompt,
        ratio: VIDEO_RATIOS[request.ratio],
        duration: request.durationSeconds,
    }
}

export async function generateRunwayVideo(request: EngineRequest): Promise<Blob[]> {
    const taskId = await submitOrResume(request, async () =>
        createRunwayTask(
            request,
            request.firstFrame === undefined ? 'text_to_video' : 'image_to_video',
            request.listingId === undefined
                ? await genVideoBody(request)
                : await listedVideoBody(request, request.listingId),
        ),
    )

    return [await collectRunwayTask(request, taskId, { minutes: 30, type: 'video/mp4' })]
}
