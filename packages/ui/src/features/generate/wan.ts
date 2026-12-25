import { httpFetch } from '../../lib/http'
import { alibabaApiRoot, alibabaHeadersOf, toAlibabaError } from './alibaba'
import { encodeDataUri } from './base64'
import { GenerationError, nothingToFollowError, offlineError } from './errors'
import type { EngineRequest } from './request'
import { awaitJob, fetchBinary, readJson, submitOrResume } from './shared'

/**
 * Wan, split from the Qwen image module because it is a different lifecycle:
 * an async task is created, polled, and its finished clip downloaded from a
 * short-lived URL.
 */

interface WanTask {
    readonly output?: {
        readonly task_id?: string
        readonly task_status?: string
        readonly video_url?: string
        readonly message?: string
    }
}

/**
 * Wan 3 and HappyWan share one request body: one model per tier, and either
 * frames or references. HappyWan only raises the limits.
 */
const WORKSPACE_VIDEO_MODELS: Readonly<Record<string, string>> = {
    'wan-3': 'wan3.0-video',
    'wan-3-prime': 'wan3.0-video-prime',
    happywan: 'happywan',
    'happywan-prime': 'happywan-prime',
}

async function wanBody(request: EngineRequest): Promise<Record<string, unknown>> {
    const { firstFrame, lastFrame, references } = request
    if (lastFrame !== undefined && firstFrame === undefined) {
        throw new GenerationError(
            'Wan takes a last frame only with a first frame. Add a first frame or remove the last one.',
        )
    }
    if (references.length > 0 && (firstFrame !== undefined || lastFrame !== undefined)) {
        throw new GenerationError(
            'Wan takes frames or reference pictures, not both. Remove one or the other.',
        )
    }
    const media = [
        ...(firstFrame === undefined
            ? []
            : [{ type: 'first_frame', url: await encodeDataUri(firstFrame) }]),
        ...(lastFrame === undefined
            ? []
            : [{ type: 'last_frame', url: await encodeDataUri(lastFrame) }]),
        ...(await Promise.all(
            references.map(async (file) => ({
                type: 'reference_image',
                url: await encodeDataUri(file),
            })),
        )),
    ]
    return {
        model: WORKSPACE_VIDEO_MODELS[request.modelId],
        input: {
            prompt: request.prompt,
            ...(media.length === 0 ? {} : { media }),
        },
        parameters: {
            resolution: request.resolution.toUpperCase(),
            ratio: request.ratio,
            duration: request.durationSeconds,
            audio: true,
            watermark: false,
        },
    }
}

/** Starts the async Wan task and returns its id. */
async function createWanTask(request: EngineRequest): Promise<string> {
    const root = alibabaApiRoot(request)
    const payload = await wanBody(request)
    let created: Response

    try {
        created = await httpFetch(`${root}/services/aigc/video-generation/video-synthesis`, {
            headers: {
                ...alibabaHeadersOf(request),
                'X-DashScope-Async': 'enable',
            },
            json: payload,
        })
    } catch (error: unknown) {
        throw offlineError('Alibaba', error)
    }

    if (!created.ok) {
        throw await toAlibabaError(created)
    }

    const task = (await readJson(created)) as WanTask | null
    const taskId = task?.output?.task_id

    if (typeof taskId !== 'string' || taskId === '') {
        throw nothingToFollowError('Alibaba')
    }

    return taskId
}

/** One answer about a task: the finished one, or null while it renders. */
async function readTask(response: Response): Promise<WanTask | null> {
    if (!response.ok) {
        throw await toAlibabaError(response)
    }

    const task = (await readJson(response)) as WanTask | null
    const status = task?.output?.task_status

    if (status === 'FAILED' || status === 'CANCELED' || status === 'UNKNOWN') {
        throw new GenerationError(task?.output?.message ?? 'Alibaba could not finish this video.')
    }

    return status === 'SUCCEEDED' ? task : null
}

export async function generateAlibabaVideo(request: EngineRequest): Promise<Blob[]> {
    const taskId = await submitOrResume(request, () => createWanTask(request))
    const finished = await awaitJob({
        provider: 'Alibaba',
        url: `${alibabaApiRoot(request)}/tasks/${taskId}`,
        headers: alibabaHeadersOf(request),
        intervalMs: 10_000,
        minutes: 15,
        read: readTask,
    })
    const url = finished.output?.video_url

    if (typeof url !== 'string' || url === '') {
        throw new GenerationError('Alibaba finished the run but returned no video.')
    }

    return [await fetchBinary('Alibaba', url, 'video/mp4')]
}
