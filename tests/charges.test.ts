// @vitest-environment node
import { beforeEach, expect, test, vi } from 'vitest'

import {
    REMOVE_BACKGROUND,
    UPSCALE,
    type ImageModel,
} from '../packages/ui/src/features/create/catalog'
import { runGeneration } from '../packages/ui/src/features/generate/engine'
import { LostTouchError } from '../packages/ui/src/features/generate/errors'
import { newJob } from '../packages/ui/src/features/generate/job'
import type { EngineRequest } from '../packages/ui/src/features/generate/request'
import { httpFetch } from '../packages/ui/src/lib/http'
import { modelRequest, referenceImage } from './model-request'

vi.mock('../packages/ui/src/lib/http', () => ({ httpFetch: vi.fn() }))

const FILE = 'https://results.example/file'
const POLL = 'https://api.eu.bfl.ai/v1/get_result?id=a'
const picture = { b64_json: btoa('image') }

beforeEach(() => {
    vi.mocked(httpFetch).mockReset()
})

async function chargesFor(
    request: EngineRequest,
    answers: readonly unknown[],
): Promise<readonly number[]> {
    for (const answer of answers) {
        vi.mocked(httpFetch).mockResolvedValueOnce(Response.json(answer))
    }
    vi.mocked(httpFetch).mockResolvedValue(new Response('file'))
    const charges: number[] = []
    await runGeneration({
        ...request,
        onCharged: (usd) => {
            charges.push(usd)
        },
    })

    return charges
}

test('xAI counts in ten-billionths of a dollar', async () => {
    const usage = { cost_in_usd_ticks: 1_400_000_000 }
    await expect(
        chargesFor(modelRequest('grok-imagine-image-2'), [{ data: [picture], usage }]),
    ).resolves.toEqual([0.14])

    vi.mocked(httpFetch).mockReset()
    await expect(
        chargesFor(modelRequest('grok-imagine-video-1-5'), [
            { request_id: 'a' },
            { status: 'done', video: { url: FILE }, usage },
        ]),
    ).resolves.toEqual([0.14])
})

test('Black Forest Labs counts in cents, and the settled price beats the quoted one', async () => {
    const accepted = { id: 'a', polling_url: POLL, cost: 7.5 }
    const ready = { status: 'Ready', result: { sample: FILE } }
    await expect(chargesFor(modelRequest('flux-3-image'), [accepted, ready])).resolves.toEqual([
        0.075,
    ])

    vi.mocked(httpFetch).mockReset()
    await expect(
        chargesFor(modelRequest('flux-3-video'), [accepted, { ...ready, cost: 136 }]),
    ).resolves.toEqual([1.36])
})

test('Recraft counts in tenths of a cent', async () => {
    await expect(
        chargesFor(modelRequest('recraft-v4-1'), [{ data: [picture], credits: 35 }]),
    ).resolves.toEqual([0.035])
})

test('a run that names no price reports none', async () => {
    await expect(chargesFor(modelRequest('recraft-v4-1'), [{ data: [picture] }])).resolves.toEqual(
        [],
    )
})

/** What the gallery's Upscale and Remove background buttons start. */
function toolRequest(model: ImageModel, references: readonly File[]): EngineRequest {
    const job = newJob({
        via: 'recraft',
        model,
        prompt: model.name,
        settings: {
            modelId: model.id,
            aspectRatio: '3:2',
            resolution: '2K',
            quality: 'high',
            outputCount: 1,
            durationSeconds: 5,
        },
        references,
    })

    return {
        mode: job.kind,
        providerId: job.via,
        credentials: { apiKey: 'test-key' },
        modelId: job.modelId,
        prompt: job.prompt,
        count: job.count,
        ratio: job.ratio,
        resolution: job.resolution,
        quality: job.quality,
        durationSeconds: job.durationSeconds,
        references,
    }
}

test.each([
    [UPSCALE, 'crispUpscale', 4, 0.004],
    [REMOVE_BACKGROUND, 'removeBackground', 10, 0.01],
])('a tool sends the picture itself and records its price', async (model, path, units, usd) => {
    const charges = await chargesFor(toolRequest(model, [referenceImage()]), [
        { image: picture, credits: units },
    ])
    expect(charges).toEqual([usd])
    const [url, init] = vi.mocked(httpFetch).mock.calls[0] ?? []
    expect(url).toBe(`https://external.api.recraft.ai/v1/images/${path}`)
    expect(init?.form?.get('file')).toBeInstanceOf(File)
    expect(init?.form?.get('response_format')).toBe('b64_json')
})

test('a tool explains a picture it cannot take', async () => {
    vi.mocked(httpFetch).mockResolvedValueOnce(
        Response.json({ code: 'invalid_request_parameter', message: 'x' }, { status: 400 }),
    )
    await expect(runGeneration(toolRequest(REMOVE_BACKGROUND, [referenceImage()]))).rejects.toThrow(
        'picture of this size',
    )
    await expect(runGeneration(toolRequest(UPSCALE, []))).rejects.toThrow('no picture')
})

const accepted = { code: 0, data: { id: 'a', task_id: 'a' }, id: 'a', polling_url: POLL }

/** Models that make a picture elsewhere first: the maker's answer once it has the run. */
test.each<[string, unknown]>([
    ['kling-image-3', accepted],
    ['kling-image-4', accepted],
    ['flux-2-pro', accepted],
    ['gen-4-image', accepted],
    ['imagineart-2-0', accepted],
    ['ideogram-v3', { data: [{ url: FILE }] }],
    ['ideogram-v4', { data: [{ url: FILE }] }],
    ['ideogram-v4-6', { data: [{ url: FILE }] }],
    ['minimax-h3-image', { data: [{ url: FILE }] }],
    ['z-image-turbo', { output: { choices: [{ message: { content: [{ image: FILE }] } }] } }],
])('%s says that the run was taken, also when it then fails', async (modelId, answer) => {
    vi.mocked(httpFetch)
        .mockResolvedValueOnce(Response.json(answer))
        .mockResolvedValue(new Response(null, { status: 404 }))
    const onAccepted = vi.fn<(ticket?: string) => void>()
    await expect(runGeneration(modelRequest(modelId, { onAccepted }))).rejects.toThrow()
    // Without a ticket, because a picture is not asked for again after a restart.
    expect(onAccepted.mock.calls).toEqual([[]])
})

test('a refused picture was never taken', async () => {
    vi.mocked(httpFetch).mockResolvedValueOnce(Response.json({}, { status: 402 }))
    const onAccepted = vi.fn<(ticket?: string) => void>()
    await expect(runGeneration(modelRequest('flux-2-pro', { onAccepted }))).rejects.toThrow()
    expect(onAccepted).not.toHaveBeenCalled()
})

/** Every maker that hands out a job, saying yes to a run and nothing else. */
test.each<[string, unknown, Partial<EngineRequest>?]>([
    ['kling-2-6', { code: 0, data: {} }],
    ['kling-3-0', { code: 0, data: {} }],
    ['kling-image-4', { code: 0 }],
    ['kling-image-3', null],
    ['flux-2-pro', {}],
    ['flux-3-video', {}],
    ['gen-4-5', {}],
    ['imagineart-2-0', {}],
    ['seedance-2-6', {}],
    ['gemini-omni-flash', {}],
    ['wan-3', {}],
    ['minimax-h3', {}],
    ['grok-imagine-video-1-5', {}],
    ['seedance-2-6', {}, { providerId: 'openrouter', listingId: 'bytedance/seedance-2.6' }],
])('%s taking a run without saying where it is may still bill it', async (modelId, answer, via) => {
    vi.mocked(httpFetch).mockResolvedValueOnce(Response.json(answer))
    await expect(runGeneration(modelRequest(modelId, via))).rejects.toBeInstanceOf(LostTouchError)
})
