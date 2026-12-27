// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { runGeneration } from '../packages/ui/src/features/generate/engine'
import { LostTouchError } from '../packages/ui/src/features/generate/errors'
import { verifyOpenRouterKey } from '../packages/ui/src/features/generate/openrouter-api'
import type { EngineRequest } from '../packages/ui/src/features/generate/request'
import { httpFetch } from '../packages/ui/src/lib/http'
import { modelRequest, referenceImage } from './model-request'

vi.mock('../packages/ui/src/lib/http', () => ({ httpFetch: vi.fn() }))

const POLLING_URL = 'https://eu.openrouter.ai/api/v1/videos/gen-vid-1'
const CLIP_URL = `${POLLING_URL}/content?index=0`
const DATA_URL = /^data:image\/png;base64,/u

beforeEach(() => {
    vi.mocked(httpFetch).mockReset()
})

afterEach(() => {
    vi.useRealTimers()
})

function image(cost: number | null = null): Response {
    return Response.json({
        data: [{ b64_json: btoa('image'), media_type: 'image/webp' }],
        usage: { cost },
    })
}

function through(
    modelId: string,
    listingId: string,
    overrides: Partial<EngineRequest> = {},
): EngineRequest {
    return modelRequest(modelId, { providerId: 'openrouter', listingId, ...overrides })
}

function sentBody(call = 0): unknown {
    return vi.mocked(httpFetch).mock.calls[call]?.[1]?.json
}

test('GPT Image gets exact pixels, its quality and the references as data URLs', async () => {
    vi.mocked(httpFetch).mockResolvedValueOnce(image())
    const [blob] = await runGeneration(
        through('gpt-image-2', 'openai/gpt-image-2', {
            ratio: '16:9',
            resolution: '4K',
            quality: 'high',
            references: [referenceImage()],
        }),
    )
    expect(blob?.type).toBe('image/webp')
    expect(vi.mocked(httpFetch)).toHaveBeenCalledWith(
        'https://openrouter.ai/api/v1/images',
        expect.objectContaining({ headers: { Authorization: 'Bearer test-key' } }),
    )
    expect(sentBody()).toEqual({
        model: 'openai/gpt-image-2',
        prompt: 'A lighthouse',
        size: '3840x2160',
        quality: 'high',
        input_references: [
            { type: 'image_url', image_url: { url: expect.stringMatching(DATA_URL) } },
        ],
    })
})

test.each([
    ['nano-banana-3', 'google/gemini-nano-banana-3', { aspect_ratio: '1:1', resolution: '2K' }],
    // One size only, so the resolution stays home.
    ['nano-banana', 'google/gemini-2.5-flash-image', { aspect_ratio: '1:1' }],
    ['flux-2-pro', 'black-forest-labs/flux.2-pro', { size: '2048x2048' }],
    [
        'flux-3-1-image-fast',
        'black-forest-labs/flux-3-1-image',
        { aspect_ratio: '1:1', resolution: '2K', quality: 'low' },
    ],
])('%s is sized the way %s takes it', async (modelId, listingId, fields) => {
    vi.mocked(httpFetch).mockResolvedValueOnce(image())
    await runGeneration(through(modelId, listingId, { resolution: '2K', quality: '' }))
    expect(sentBody()).toEqual({ model: listingId, prompt: 'A lighthouse', ...fields })
})

test('several images are one request each and their charges add up', async () => {
    vi.mocked(httpFetch).mockImplementation(() => Promise.resolve(image(0.04)))
    let charged = 0
    const blobs = await runGeneration(
        through('nano-banana-3', 'google/gemini-nano-banana-3', {
            count: 3,
            onCharged: (usd) => {
                charged += usd
            },
        }),
    )
    expect(blobs).toHaveLength(3)
    expect(httpFetch).toHaveBeenCalledTimes(3)
    expect(charged).toBeCloseTo(0.12)
})

test.each([
    [402, { limit_source: 'openrouter_credits' }, '', 'at least $1 of credit'],
    [402, { limit_source: 'openrouter_in_flight_budget' }, '', 'Wait for them to finish'],
    [402, { limit_source: 'openrouter_key_limit' }, '', 'reached its spending limit'],
    [403, { limit_source: 'openrouter_guardrail_budget' }, '', 'reached its spending limit'],
    [403, { reasons: ['violence'], flagged_input: 'x' }, 'Flagged', 'content rules'],
    [403, undefined, 'Request blocked: prompt injection', 'does not let this key make this'],
    [404, undefined, 'No endpoints found', 'no longer offers this model'],
    [400, undefined, 'google/gone is not a valid model ID', 'no longer offers this model'],
    [401, undefined, 'No auth credentials found', 'rejected the key'],
])('a %i with %o says what to do about it', async (code, metadata, message, sentence) => {
    vi.mocked(httpFetch).mockResolvedValueOnce(
        Response.json({ error: { code, message, metadata } }, { status: code }),
    )
    await expect(
        runGeneration(through('nano-banana-3', 'google/gemini-nano-banana-3')),
    ).rejects.toThrow(sentence)
})

test('a video is submitted once, followed on its own region and charged when it lands', async () => {
    vi.mocked(httpFetch)
        .mockResolvedValueOnce(
            Response.json({ id: 'gen-vid-1', polling_url: POLLING_URL }, { status: 202 }),
        )
        .mockResolvedValueOnce(
            Response.json({
                status: 'completed',
                unsigned_urls: [CLIP_URL],
                usage: { cost: 0.55 },
            }),
        )
        .mockResolvedValueOnce(new Response('clip', { headers: { 'Content-Type': 'video/mp4' } }))
    const onAccepted = vi.fn<(ticket?: string) => void>()
    const onCharged = vi.fn<(usd: number) => void>()
    const [clip] = await runGeneration(
        through('seedance-2-6', 'bytedance/seedance-2.6', {
            firstFrame: referenceImage(),
            lastFrame: referenceImage(),
            quality: '',
            onAccepted,
            onCharged,
        }),
    )
    expect(clip?.type).toBe('video/mp4')
    expect(sentBody()).toEqual({
        model: 'bytedance/seedance-2.6',
        prompt: 'A lighthouse',
        duration: 8,
        resolution: '720p',
        aspect_ratio: '16:9',
        frame_images: ['first_frame', 'last_frame'].map((frame) => ({
            type: 'image_url',
            image_url: { url: expect.stringMatching(DATA_URL) },
            frame_type: frame,
        })),
    })
    expect(onAccepted.mock.calls).toEqual([[POLLING_URL]])
    expect(onCharged.mock.calls).toEqual([[0.55]])
    for (const [index, url] of [POLLING_URL, CLIP_URL].entries()) {
        expect(vi.mocked(httpFetch).mock.calls[index + 1]).toEqual([
            url,
            { headers: { Authorization: 'Bearer test-key' } },
        ])
    }
})

test('a finished clip that is not stored yet is asked for again, and one that is gone is not', async () => {
    vi.useFakeTimers()
    const finished = () => Response.json({ status: 'completed', unsigned_urls: [CLIP_URL] })
    const request = through('seedance-2-6', 'bytedance/seedance-2.6', { ticket: POLLING_URL })
    vi.mocked(httpFetch)
        .mockResolvedValueOnce(finished())
        .mockResolvedValueOnce(Response.json({}, { status: 404 }))
        .mockResolvedValueOnce(new Response('clip'))
    const run = expect(runGeneration(request)).resolves.toHaveLength(1)
    await vi.advanceTimersByTimeAsync(10_000)
    await run

    vi.mocked(httpFetch)
        .mockResolvedValueOnce(finished())
        .mockResolvedValueOnce(Response.json({}, { status: 410 }))
    await expect(runGeneration(request)).rejects.toThrow('no longer has this one')
})

test('a blocked clip reads as refused content', async () => {
    vi.mocked(httpFetch).mockResolvedValueOnce(
        Response.json({
            status: 'failed',
            error: 'Generated video rejected by content moderation.',
        }),
    )
    await expect(
        runGeneration(through('seedance-2-6', 'bytedance/seedance-2.6', { ticket: POLLING_URL })),
    ).rejects.toThrow('content rules')
})

test('frames next to references are refused before anything is sent', async () => {
    await expect(
        runGeneration(
            through('seedance-2-6', 'bytedance/seedance-2.6', {
                firstFrame: referenceImage(),
                references: [referenceImage()],
            }),
        ),
    ).rejects.toThrow('not both')
    expect(httpFetch).not.toHaveBeenCalled()
})

test('an unclear answer to a video submit never says to just try again', async () => {
    vi.mocked(httpFetch).mockResolvedValueOnce(new Response(null, { status: 503 }))
    const run = runGeneration(through('seedance-2-6', 'bytedance/seedance-2.6'))
    await expect(run).rejects.toThrow('Look at your activity')
    await expect(run).rejects.toBeInstanceOf(LostTouchError)
    expect(httpFetch).toHaveBeenCalledTimes(1)
})

test.each([
    [200, { data: { limit_remaining: null } }, { ok: true }],
    [200, { data: { limit_remaining: 0 } }, { ok: true, warning: expect.any(String) }],
    [401, { error: { code: 401 } }, { ok: false, message: expect.stringContaining('sk-or-') }],
])('checking a key that answers %i with %o', async (status, body, verdict) => {
    vi.mocked(httpFetch).mockResolvedValueOnce(Response.json(body, { status }))
    await expect(verifyOpenRouterKey('sk-or-v1-test')).resolves.toEqual(verdict)
})

test('Riverflow refuses pictures past the 4.5 MB request cap before sending', async () => {
    const photo = new File([new Uint8Array(2_000_000)], 'photo.png', { type: 'image/png' })
    const riverflow = (references: readonly File[]) =>
        runGeneration(through('riverflow-2-7-pro', 'sourceful/riverflow-v2.7-pro', { references }))

    await expect(riverflow([photo, photo])).rejects.toThrow('4.5 MB at once')
    expect(httpFetch).not.toHaveBeenCalled()

    vi.mocked(httpFetch).mockResolvedValueOnce(image())
    await expect(riverflow([photo])).resolves.toHaveLength(1)
})

test('mischief 2 refuses an end frame without a start frame before sending', async () => {
    await expect(
        runGeneration(through('mischief-2', 'tbc/mischief-2', { lastFrame: referenceImage() })),
    ).rejects.toThrow('only with a first frame')
    expect(httpFetch).not.toHaveBeenCalled()
})
