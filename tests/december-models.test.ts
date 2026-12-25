// @vitest-environment node
import { beforeEach, expect, test, vi } from 'vitest'

import { VIDEO_MODELS } from '../packages/ui/src/features/create/catalog'
import { estimateCost } from '../packages/ui/src/features/create/pricing'
import { runGeneration } from '../packages/ui/src/features/generate/engine'
import { httpFetch } from '../packages/ui/src/lib/http'
import { modelRequest, referenceImage } from './model-request'

/** FLUX 3.1 Video and Video Fast, Kling 4.5 Preview and Seedance 2.6. */

vi.mock('../packages/ui/src/lib/http', () => ({ httpFetch: vi.fn() }))
const url = 'https://results.example/video.mp4'

beforeEach(() => {
    vi.mocked(httpFetch).mockReset()
    vi.mocked(httpFetch).mockResolvedValue(
        new Response('video', { headers: { 'Content-Type': 'video/mp4' } }),
    )
})

test.each([
    ['flux-3-1-video', 'quality'],
    ['flux-3-1-video-fast', 'fast'],
])('%s shares the FLUX 3.1 endpoint and sends references as images', async (modelId, mode) => {
    vi.mocked(httpFetch)
        .mockResolvedValueOnce(Response.json({ polling_url: 'https://api.bfl.ai/poll/task' }))
        .mockResolvedValueOnce(Response.json({ status: 'Ready', result: { sample: url } }))
    await runGeneration(modelRequest(modelId, { references: [referenceImage()], resolution: '4K' }))
    const create = vi.mocked(httpFetch).mock.calls[0]
    expect(create?.[0]).toBe('https://api.bfl.ai/v1/flux-3.1-video')
    expect(create?.[1]?.json).toEqual({
        prompt: 'A lighthouse',
        mode,
        duration: 8,
        resolution: 'uhd',
        aspect_ratio: '16:9',
        references: [{ type: 'image', base64: expect.stringContaining('data:image/png') }],
    })
})

test('FLUX 3.1 Video rejects a start frame with references before sending a request', async () => {
    await expect(
        runGeneration(
            modelRequest('flux-3-1-video', {
                firstFrame: referenceImage(),
                references: [referenceImage()],
            }),
        ),
    ).rejects.toThrow('takes a first frame or reference pictures, not both')
    expect(httpFetch).not.toHaveBeenCalled()
})

test('FLUX 3.1 Video bills reference runs at its higher reference rate', () => {
    const fast = VIDEO_MODELS.find((model) => model.id === 'flux-3-1-video-fast')
    if (fast === undefined) throw new Error('Missing FLUX 3.1 Video Fast')
    const settings = {
        modelId: fast.id,
        aspectRatio: '16:9',
        resolution: '4K',
        quality: 'high',
        outputCount: 1,
        durationSeconds: 10,
    } as const
    expect(estimateCost(fast, settings)).toBeCloseTo(3.9, 8)
    expect(estimateCost(fast, settings, 2)).toBeCloseTo(4.2, 8)
})

const klingTask = () => Response.json({ code: 0, data: { id: 'task' } })
const klingDone = () =>
    Response.json({ code: 0, data: [{ status: 'succeeded', outputs: [{ type: 'video', url }] }] })

test('Kling 4.5 Preview sends text runs to its own endpoint without the audio switches', async () => {
    vi.mocked(httpFetch).mockResolvedValueOnce(klingTask()).mockResolvedValueOnce(klingDone())
    await runGeneration(
        modelRequest('kling-4-5-preview', { resolution: '1080p', durationSeconds: 45 }),
    )
    const create = vi.mocked(httpFetch).mock.calls[0]
    expect(create?.[0]).toBe('https://api-singapore.klingai.com/text-to-video/kling-4.5-preview')
    expect(create?.[1]?.json).toEqual({
        prompt: 'A lighthouse',
        settings: { resolution: '1080p', duration: 45, aspect_ratio: '16:9' },
    })
})

test('Kling 4.5 Preview animates between a start and an end frame', async () => {
    vi.mocked(httpFetch).mockResolvedValueOnce(klingTask()).mockResolvedValueOnce(klingDone())
    await runGeneration(
        modelRequest('kling-4-5-preview', {
            firstFrame: referenceImage(),
            lastFrame: referenceImage(),
        }),
    )
    const create = vi.mocked(httpFetch).mock.calls[0]
    expect(create?.[0]).toBe('https://api-singapore.klingai.com/image-to-video/kling-4.5-preview')
    expect(create?.[1]?.json).toMatchObject({
        contents: [
            { type: 'prompt', text: 'A lighthouse' },
            { type: 'first_frame' },
            { type: 'last_frame' },
        ],
        settings: { resolution: '480p', duration: 8 },
    })
})

test('Kling 4.5 Preview refuses reference images before sending a request', async () => {
    await expect(
        runGeneration(modelRequest('kling-4-5-preview', { references: [referenceImage()] })),
    ).rejects.toThrow('no reference pictures')
    expect(httpFetch).not.toHaveBeenCalled()
})

test('Seedance 2.6 sends its dated id with audio on', async () => {
    vi.mocked(httpFetch)
        .mockResolvedValueOnce(Response.json({ id: 'task' }))
        .mockResolvedValueOnce(Response.json({ status: 'succeeded', content: { video_url: url } }))
    await runGeneration(modelRequest('seedance-2-6', { resolution: '4K' }))
    expect(vi.mocked(httpFetch).mock.calls[0]?.[1]?.json).toMatchObject({
        model: 'dreamina-seedance-2-6-261215',
        resolution: '4k',
        generate_audio: true,
    })
})

test('Seedance 2.6 refuses frames with references before sending a request', async () => {
    await expect(
        runGeneration(
            modelRequest('seedance-2-6', {
                firstFrame: referenceImage(),
                references: [referenceImage()],
            }),
        ),
    ).rejects.toThrow('take frames or reference pictures, not both')
    expect(httpFetch).not.toHaveBeenCalled()
})

test.each([
    ['kling-4-5-preview', '1080p', 2.46],
    ['seedance-2-6', '4K', 10.11],
] as const)('%s estimates a ten second %s clip at list price', (modelId, resolution, cost) => {
    const model = VIDEO_MODELS.find((entry) => entry.id === modelId)
    if (model === undefined) throw new Error(`Missing ${modelId}`)
    const settings = {
        modelId,
        aspectRatio: '16:9',
        resolution,
        quality: 'high',
        outputCount: 1,
        durationSeconds: 10,
    } as const
    expect(estimateCost(model, settings)).toBeCloseTo(cost, 8)
})

test('Seedance refuses references past the 64 MB request body before sending', async () => {
    const large = new File([new Uint8Array(3 * 1024 * 1024)], 'large.png', { type: 'image/png' })
    await expect(
        runGeneration(
            modelRequest('seedance-2-6', { references: Array.from({ length: 30 }, () => large) }),
        ),
    ).rejects.toThrow('64 MB at once')
    expect(httpFetch).not.toHaveBeenCalled()
})

test('Seedance refuses an end frame without a start frame before sending', async () => {
    await expect(
        runGeneration(modelRequest('seedance-2-6', { lastFrame: referenceImage() })),
    ).rejects.toThrow('only with a first frame')
    expect(httpFetch).not.toHaveBeenCalled()
})
