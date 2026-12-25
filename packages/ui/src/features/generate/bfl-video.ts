import { encodeDataUri } from './base64'
import { collectBfl, submitBfl } from './bfl'
import { GenerationError } from './errors'
import type { EngineRequest } from './request'
import { submitOrResume } from './shared'

/** FLUX.3 and FLUX 3.1 Video, on the same task flow as the Black Forest Labs image models. */

/** FLUX video speaks lowercase bands; the catalog's tiers name the same pixels. */
const FLUX_VIDEO_RESOLUTIONS: Readonly<Record<string, string>> = {
    '720p': 'hd',
    '1080p': 'fhd',
    '2K': 'qhd',
    '4K': 'uhd',
}

/**
 * The keyframes field: a bare still is the opening frame, and a closing frame
 * is pinned to the clip's last second with a timestamped pair.
 */
async function fluxVideoKeyframes(request: EngineRequest): Promise<unknown> {
    const { firstFrame, lastFrame } = request

    if (lastFrame !== undefined && firstFrame === undefined) {
        throw new GenerationError(
            'FLUX.3 takes a last frame only with a first frame. Add a first frame or remove the last one.',
        )
    }

    if (firstFrame === undefined) {
        return undefined
    }

    const first = await encodeDataUri(firstFrame)

    if (lastFrame === undefined) {
        return first
    }

    return [
        [0, first],
        [request.durationSeconds, await encodeDataUri(lastFrame)],
    ]
}

/** The FLUX.3 body: the workflow is its `mode`, and frames ride as keyframes. */
async function fluxThreeVideoBody(request: EngineRequest): Promise<Record<string, unknown>> {
    const keyframes = await fluxVideoKeyframes(request)

    return {
        prompt: request.prompt,
        mode: keyframes === undefined ? 't2v' : 'i2v',
        duration: request.durationSeconds,
        resolution: FLUX_VIDEO_RESOLUTIONS[request.resolution] ?? 'hd',
        aspect_ratio: request.ratio,
        generate_audio: true,
        ...(keyframes === undefined ? {} : { keyframes }),
    }
}

/**
 * The FLUX 3.1 body. `mode` picks fast or quality, and the inputs pick the
 * workflow: a start frame animates it, references guide it, never both.
 * Audio is always on, so there is no switch for it.
 */
async function fluxThreeOneVideoBody(request: EngineRequest): Promise<Record<string, unknown>> {
    const { firstFrame, lastFrame, references } = request

    if (lastFrame !== undefined) {
        throw new GenerationError(
            'FLUX 3.1 Video takes no last frame. Remove it or switch to FLUX.3 Video.',
        )
    }

    if (firstFrame !== undefined && references.length > 0) {
        throw new GenerationError(
            'FLUX 3.1 Video takes a first frame or reference pictures, not both. Remove one or the other.',
        )
    }

    return {
        prompt: request.prompt,
        mode: request.modelId.endsWith('-fast') ? 'fast' : 'quality',
        duration: request.durationSeconds,
        resolution: FLUX_VIDEO_RESOLUTIONS[request.resolution] ?? 'hd',
        aspect_ratio: request.ratio,
        ...(firstFrame === undefined ? {} : { start_frame: await encodeDataUri(firstFrame) }),
        ...(references.length === 0
            ? {}
            : {
                  references: await Promise.all(
                      references.slice(0, 8).map(async (file) => ({
                          type: 'image',
                          base64: await encodeDataUri(file),
                      })),
                  ),
              }),
    }
}

export async function generateBflVideo(request: EngineRequest): Promise<Blob[]> {
    let credits: number | null | undefined

    const pollingUrl = await submitOrResume(request, async () => {
        const job = request.modelId.startsWith('flux-3-1-video')
            ? await submitBfl(request, 'flux-3.1-video', await fluxThreeOneVideoBody(request))
            : await submitBfl(request, 'flux-3-video', await fluxThreeVideoBody(request))
        credits = job.credits

        return job.pollingUrl
    })

    return [await collectBfl(request, { pollingUrl, credits }, { minutes: 15, type: 'video/mp4' })]
}
