// @vitest-environment node
import { beforeEach, expect, test, vi } from 'vitest'

import { VIDEO_MODELS } from '../packages/ui/src/features/create/catalog'
import { estimateCost } from '../packages/ui/src/features/create/pricing'
import { runGeneration } from '../packages/ui/src/features/generate/engine'
import { httpFetch } from '../packages/ui/src/lib/http'
import { modelRequest, referenceImage } from './model-request'

/** FLUX 3.1 Video and FLUX 3.1 Video Fast. */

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
    ).rejects.toThrow(/either a start frame or reference images/u)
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
