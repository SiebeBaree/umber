/* eslint-disable import/max-dependencies -- Exercises the shared engine, catalog and persisted records together. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { IMAGE_MODELS, VIDEO_MODELS } from '../packages/ui/src/features/create/catalog'
import { estimateCost } from '../packages/ui/src/features/create/pricing'
import * as gallery from '../packages/ui/src/features/gallery/creations-db'
import { runGeneration } from '../packages/ui/src/features/generate/engine'
import type { GenerationApi } from '../packages/ui/src/features/generate/generation-context'
import { newJob } from '../packages/ui/src/features/generate/job'
import { launchRun } from '../packages/ui/src/features/generate/run'
import type { KeysApi } from '../packages/ui/src/features/keys/keys-context'
import type {
    ImageRequest,
    McpAction,
    McpCalls,
    ReferenceImage,
    VideoRequest,
} from '../packages/ui/src/features/mcp/contract'
import { parseRequest } from '../packages/ui/src/features/mcp/request'
import { serveMcp } from '../packages/ui/src/features/mcp/service'

vi.mock('../packages/ui/src/features/generate/engine', () => ({ runGeneration: vi.fn() }))

const effects = {
    accepted: vi.fn(),
    adopt: vi.fn(),
    settle: vi.fn(),
    fail: vi.fn(),
    onPersisted: vi.fn(),
    wanted: () => true,
}
const credentials = vi.fn(() => Promise.resolve({ apiKey: 'private-provider-key' }))
const keys: KeysApi = {
    ready: true,
    connections: [],
    connectedProviders: new Set(
        [...IMAGE_MODELS, ...VIDEO_MODELS].map((candidate) => candidate.provider),
    ),
    credentials,
    connect: vi.fn(),
    remove: vi.fn(),
}
const generation: GenerationApi = {
    jobs: [],
    running: 0,
    completions: 0,
    clear: vi.fn(),
    clearFinished: vi.fn(),
    start: (input) => launchRun({ job: newJob(input), files: input }, credentials, effects),
}
const model =
    IMAGE_MODELS.find((candidate) => candidate.id === 'gpt-image-2.5-flare') ?? IMAGE_MODELS[0]
if (model === undefined) throw new Error('No image model in catalog')
const request: ImageRequest = {
    kind: 'image',
    model: model.id,
    prompt: 'A blue vase',
    count: 2,
    references: [],
}
/** A video model with an end frame, so every video control applies. */
const videoModel = VIDEO_MODELS.find((candidate) => candidate.assets.lastFrame)
if (videoModel === undefined) throw new Error('No video model with an end frame')
const videoRequest: VideoRequest = {
    kind: 'video',
    model: videoModel.id,
    prompt: 'A vase turning slowly',
    references: [],
}
const frame: ReferenceImage = {
    name: 'frame.png',
    mediaType: 'image/png',
    bytes: new TextEncoder().encode('image'),
}

/** Resolves with the value the shell would get, or throws the message the agent would. */
async function call<Action extends McpAction>(
    action: Action,
    input: McpCalls[Action]['input'],
    connected = keys,
): Promise<McpCalls[Action]['output']> {
    const message = { id: crypto.randomUUID(), action, input } as Parameters<typeof serveMcp>[0]
    const reply = await serveMcp(message, connected, generation)
    if (!reply.ok) throw new Error(reply.message ?? 'Unexpected failure')
    return reply.value as McpCalls[Action]['output']
}

/** jsdom's Blob lacks arrayBuffer; retain its FileReader support for recovery tests. */
function testMedia(contents: string, type = 'image/png'): Blob {
    const blob = new Blob([contents], { type })
    blob.arrayBuffer = () =>
        Promise.resolve(new Uint8Array(new TextEncoder().encode(contents)).buffer)
    return blob
}

beforeEach(async () => {
    await gallery.clearCreations()
    URL.createObjectURL = vi.fn(() => 'blob:test-image')
    URL.revokeObjectURL = vi.fn()
    vi.mocked(runGeneration).mockResolvedValue([testMedia('image bytes')])
})
afterEach(() => vi.restoreAllMocks())

test('a generation is saved, priced like the app and handed over as files', async () => {
    const result = await call('generate', request)
    const records = await gallery.listCreations()
    expect(records).toHaveLength(1)
    const [record] = records
    if (record === undefined) throw new Error('Missing generated record')
    const { model: priced, settings } = await parseRequest(request, keys.connectedProviders)
    const perImage = estimateCost(priced, { ...settings, outputCount: 1 })
    expect(result).toMatchObject({
        estimatedCost: perImage,
        // One of the two images arrived, so only one counts.
        estimatedTotalCost: perImage,
        details: {
            modelId: model.id,
            requestedCount: 2,
            savedToGallery: true,
            failures: [expect.any(String)],
        },
        outputs: [{ id: record.id, fileName: `umber-${record.id}.png`, mediaType: 'image/png' }],
    })
    expect(new TextDecoder().decode(result.outputs[0]?.bytes)).toBe('image bytes')
    expect(JSON.stringify(result.details)).not.toContain('private-provider-key')
    expect(await gallery.listUsage()).toMatchObject([{ id: record.id, estimatedCost: perImage }])

    const creation = await call('creation', { id: record.id, kinds: ['image'] })
    expect(creation.details).toMatchObject({ prompt: request.prompt, modelId: model.id })
    expect(creation.details).not.toHaveProperty('image')
    expect(creation.file).toEqual(result.outputs[0])
    await expect(call('creation', { id: record.id, kinds: ['video'] })).rejects.toThrow(
        'No creation',
    )
    await gallery.deleteCreations([record.id])
    await expect(call('creation', { id: record.id, kinds: ['image'] })).rejects.toThrow(
        'No creation',
    )
})

test('catalog and estimates use current capabilities and never contact a provider', async () => {
    vi.mocked(runGeneration).mockClear()
    expect(await call('models', 'image')).toEqual({
        connected: IMAGE_MODELS.map(({ id }) =>
            expect.objectContaining({ id, defaults: expect.anything() }),
        ),
        notConnected: [],
    })
    const google = { ...keys, connectedProviders: new Set(['google']) }
    const { connected, notConnected } = await call('models', 'video', google)
    expect(connected.length + notConnected.length).toBe(VIDEO_MODELS.length)
    expect(new Set(connected.map(({ providerId }) => providerId))).toEqual(new Set(['google']))
    expect(notConnected[0]).not.toHaveProperty('defaults')
    expect(await call('estimate', { ...request, quality: 'auto' })).toMatchObject({
        currency: 'USD',
        estimatedCost: null,
        estimatedTotalCost: null,
    })
    expect(await call('estimate', videoRequest)).toMatchObject({
        settings: { modelId: videoModel.id },
        modelName: videoModel.name,
        connected: true,
    })
    expect(runGeneration).not.toHaveBeenCalled()
})

test('a model is listed with its price per image or per second at the defaults', async () => {
    const listed = async (kind: 'image' | 'video', id: string) => {
        const { connected } = await call('models', kind)
        return connected.find((candidate) => candidate['id'] === id)
    }
    const image = await call('estimate', { ...request, count: 1 })
    expect(await listed('image', model.id)).toMatchObject({
        paidThrough: model.provider,
        defaultPrice: { usd: expect.closeTo(image.estimatedCost ?? 0, 3), per: 'image' },
    })
    const video = await call('estimate', videoRequest)
    const { settings } = await parseRequest(videoRequest, keys.connectedProviders)
    const perSecond = (video.estimatedCost ?? 0) / settings.durationSeconds
    expect(await listed('video', videoModel.id)).toMatchObject({
        defaultPrice: { usd: expect.closeTo(perSecond, 3), per: 'second' },
    })
})

test.each<Partial<ImageRequest>>([
    { model: videoModel.id },
    { quality: 'not-a-tier' },
    { resolution: '8K' },
    { aspectRatio: '7:1' },
    { aspectRatio: 'first-image' },
    { references: Array.from({ length: 100 }, () => frame) },
])('invalid image request %# is rejected before a paid call', async (override) => {
    vi.mocked(runGeneration).mockClear()
    await expect(call('generate', { ...request, ...override })).rejects.toThrow()
    expect(runGeneration).not.toHaveBeenCalled()
})

test('references use the same files and first-image ratio rules as the composer', async () => {
    const close = vi.fn()
    vi.stubGlobal(
        'createImageBitmap',
        vi.fn(() => Promise.resolve({ width: 1200, height: 800, close })),
    )
    const input = await parseRequest(
        { ...request, aspectRatio: 'first-image', references: [frame] },
        keys.connectedProviders,
    )
    expect(input.settings.aspectRatio).toBe('3:2')
    expect(input.references[0]).toBeInstanceOf(File)
    expect(input.references[0]).toMatchObject({ name: 'frame.png', type: 'image/png', size: 5 })
    expect(close).toHaveBeenCalledOnce()
    vi.unstubAllGlobals()
})

test.each<Partial<VideoRequest>>([
    { model: model.id },
    { resolution: '8K' },
    { aspectRatio: 'first-image' },
    { durationSeconds: 999 },
    { lastFrame: frame },
])('invalid video request %# is rejected before a paid call', async (override) => {
    vi.mocked(runGeneration).mockClear()
    await expect(call('generate', { ...videoRequest, ...override })).rejects.toThrow()
    expect(runGeneration).not.toHaveBeenCalled()
})

test('video references reach the most generous model cap', async () => {
    const references = Array.from({ length: 50 }, () => frame)
    const input = await parseRequest(
        { ...videoRequest, model: 'happywan', references },
        keys.connectedProviders,
    )
    expect(input.references).toHaveLength(50)
})

test('video frames map to the composer slots and clips keep their own type', async () => {
    const input = await parseRequest(
        { ...videoRequest, firstFrame: frame, lastFrame: frame },
        keys.connectedProviders,
    )
    expect(input.firstFrame).toBeInstanceOf(File)
    expect(input.lastFrame).toBeInstanceOf(File)
    vi.mocked(runGeneration).mockResolvedValueOnce([testMedia('clip bytes', 'video/mp4')])
    const { outputs } = await call('generate', videoRequest)
    expect(outputs).toMatchObject([
        { fileName: expect.stringMatching(/\.mp4$/u), mediaType: 'video/mp4' },
    ])
})

test('the images of one comparison are filed under its id', async () => {
    await call('generate', { ...request, count: 1, compareId: 'four-models' })
    expect(await gallery.listCreations()).toMatchObject([{ compareId: 'four-models' }])
})

test('what the provider says it charged is passed on, and so is that it may have charged', async () => {
    vi.mocked(runGeneration).mockImplementationOnce(({ onCharged }) => {
        onCharged?.(0.12)
        return Promise.resolve([testMedia('one'), testMedia('two')])
    })
    const { chargedCost } = await call('generate', request)
    expect(chargedCost).toBeCloseTo(0.12)
    vi.mocked(runGeneration).mockImplementationOnce(({ onAccepted }) => {
        onAccepted?.('ticket')
        return Promise.reject(new Error('The clip failed.'))
    })
    expect(
        await serveMcp({ id: 'job', action: 'generate', input: videoRequest }, keys, generation),
    ).toMatchObject({ ok: false, message: expect.any(String), charged: 'maybe' })
})

test('a model without a connected provider is refused with the way to fix it', async () => {
    const disconnected = { ...keys, connectedProviders: new Set<string>() }
    await expect(call('generate', request, disconnected)).rejects.toThrow('Umber Settings')
})

test('a storage failure still hands over the paid image and says it was not saved', async () => {
    vi.spyOn(gallery, 'saveCreations').mockRejectedValueOnce(new Error('Quota exceeded'))
    vi.mocked(runGeneration).mockResolvedValueOnce([testMedia('recover me')])
    const { details, outputs } = await call('generate', { ...request, count: 1 })
    expect(details).toMatchObject({ savedToGallery: false })
    expect(new TextDecoder().decode(outputs[0]?.bytes)).toBe('recover me')
})

test('a failure after the provider delivered is not passed off as a refusal', async () => {
    const unreadable = testMedia('charged')
    unreadable.arrayBuffer = () => Promise.reject(new Error('Out of memory'))
    vi.mocked(runGeneration).mockResolvedValueOnce([unreadable])
    expect(
        await serveMcp({ id: 'job', action: 'generate', input: request }, keys, generation),
    ).toEqual({ ok: false, message: null })
})
