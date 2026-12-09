// @vitest-environment node
import { beforeEach, expect, test, vi } from 'vitest'

import { runGeneration } from '../packages/ui/src/features/generate/engine'
import { httpFetch } from '../packages/ui/src/lib/http'
import { modelRequest, referenceImage } from './model-request'

vi.mock('../packages/ui/src/lib/http', () => ({ httpFetch: vi.fn() }))
const url = 'https://results.example/image.png'
const b64 = 'aW1hZ2U='

beforeEach(() => {
    vi.mocked(httpFetch).mockReset()
    vi.mocked(httpFetch).mockImplementation(() => Promise.resolve(new Response('image')))
})

test.each([
    ['nano-banana-2-1', 'gemini-nano-banana-2.1', '4K'],
    ['nano-banana-3', 'gemini-nano-banana-3', '8K'],
] as const)(
    '%s uses Interactions and decodes image output among text steps',
    async (modelId, wireId, resolution) => {
        vi.mocked(httpFetch).mockResolvedValueOnce(
            Response.json({
                steps: [
                    { content: [{ type: 'text', text: 'Done' }] },
                    { content: [{ type: 'image', data: b64, mime_type: 'image/png' }] },
                ],
            }),
        )
        const images = await runGeneration(
            modelRequest(modelId, { ratio: '16:9', resolution, references: [referenceImage()] }),
        )
        expect(await images[0]?.text()).toBe('image')
        expect(httpFetch).toHaveBeenCalledWith(expect.stringContaining('/interactions'), {
            headers: { 'x-goog-api-key': 'test-key' },
            json: {
                model: wireId,
                input: [
                    { type: 'image', mime_type: 'image/png', data: btoa('reference') },
                    { type: 'text', text: 'A lighthouse' },
                ],
                response_format: {
                    type: 'image',
                    mime_type: 'image/png',
                    aspect_ratio: '16:9',
                    image_size: resolution,
                },
            },
        })
    },
)

test.each(['flux-3-image', 'flux-3-image-klein', 'flux-2-klein-4b', 'flux-2-klein-9b'])(
    '%s sends its own endpoint and reference format, polls and downloads',
    async (modelId) => {
        vi.mocked(httpFetch)
            .mockResolvedValueOnce(Response.json({ polling_url: 'https://api.bfl.ai/poll/task' }))
            .mockResolvedValueOnce(Response.json({ status: 'Ready', result: { sample: url } }))
        const images = await runGeneration(
            modelRequest(modelId, { references: [referenceImage()], resolution: '2K' }),
        )
        const payload = vi.mocked(httpFetch).mock.calls[0]?.[1]?.json
        expect(vi.mocked(httpFetch).mock.calls[0]?.[0]).toBe(`https://api.bfl.ai/v1/${modelId}`)
        expect(payload).toMatchObject(
            modelId.startsWith('flux-3-image')
                ? { images: [btoa('reference')], resolution: '2k', aspect_ratio: '1:1' }
                : { input_image: btoa('reference'), width: 2048, height: 2048 },
        )
        expect(images[0]?.type).toBe('text/plain;charset=utf-8')
        expect(httpFetch).toHaveBeenLastCalledWith(url, {})
    },
)

test.each([
    ['flux-3-1-image', 'quality'],
    ['flux-3-1-image-fast', 'fast'],
])('%s shares the FLUX 3.1 endpoint and picks its mode in the body', async (modelId, mode) => {
    vi.mocked(httpFetch)
        .mockResolvedValueOnce(Response.json({ polling_url: 'https://api.bfl.ai/poll/task' }))
        .mockResolvedValueOnce(Response.json({ status: 'Ready', result: { sample: url } }))
    await runGeneration(
        modelRequest(modelId, { ratio: '21:9', references: [referenceImage()], resolution: '4K' }),
    )
    expect(httpFetch).toHaveBeenNthCalledWith(1, 'https://api.bfl.ai/v1/flux-3.1-image', {
        headers: { 'x-key': 'test-key' },
        json: {
            prompt: 'A lighthouse',
            aspect_ratio: '21:9',
            resolution: '4k',
            images: [btoa('reference')],
            mode,
            output_format: 'png',
        },
    })
})

test.each([
    ['qwen-image-3', 'qwen-image-3.0'],
    ['qwen-image-2-1-pro', 'qwen-image-2.1-pro'],
    ['qwen-image-2-1-turbo', 'qwen-image-2.1-turbo'],
    ['wan-2-7-image', 'wan2.7-image'],
    ['wan-2-7-image-pro', 'wan2.7-image-pro'],
])('%s preserves reference images and native output count', async (modelId, wireId) => {
    vi.mocked(httpFetch).mockResolvedValueOnce(
        Response.json({
            output: { choices: [{ message: { content: [{ image: url }, { image: url }] } }] },
        }),
    )
    const images = await runGeneration(
        modelRequest(modelId, { count: 2, references: [referenceImage()] }),
    )
    expect(images).toHaveLength(2)
    expect(vi.mocked(httpFetch).mock.calls[0]?.[1]?.json).toMatchObject({
        model: wireId,
        input: {
            messages: [
                {
                    role: 'user',
                    content: [
                        { image: `data:image/png;base64,${btoa('reference')}` },
                        { text: 'A lighthouse' },
                    ],
                },
            ],
        },
        parameters: { n: 2, watermark: false },
    })
    if (modelId.startsWith('wan')) {
        expect(vi.mocked(httpFetch).mock.calls[0]?.[0]).toContain(
            'workspace-123.ap-southeast-1.maas.aliyuncs.com',
        )
        expect(vi.mocked(httpFetch).mock.calls[0]?.[1]?.json).toMatchObject({
            parameters: { enable_sequential: false },
        })
    }
})

test('Wan rejects missing workspace and unsupported 4K editing before charging', async () => {
    await expect(
        runGeneration(modelRequest('wan-2-7-image', { credentials: { apiKey: 'test-key' } })),
    ).rejects.toThrow('workspace ID')
    await expect(
        runGeneration(
            modelRequest('wan-2-7-image-pro', { resolution: '4K', references: [referenceImage()] }),
        ),
    ).rejects.toThrow('up to 2K')
    expect(httpFetch).not.toHaveBeenCalled()
})

test('Z-Image uses one call per output without paid prompt expansion', async () => {
    vi.mocked(httpFetch).mockImplementation((address) =>
        Promise.resolve(
            address === url
                ? new Response('image')
                : Response.json({
                      output: { choices: [{ message: { content: [{ image: url }] } }] },
                  }),
        ),
    )
    const images = await runGeneration(modelRequest('z-image-turbo', { count: 2 }))
    expect(images).toHaveLength(2)
    const creates = vi.mocked(httpFetch).mock.calls.filter(([address]) => address !== url)
    expect(creates).toHaveLength(2)
    expect(creates[0]?.[1]?.json).toMatchObject({
        model: 'z-image-turbo',
        parameters: { prompt_extend: false, size: '1024*1024' },
    })
})

test.each([
    ['kling-image-3', 'kling-v3', 'generations'],
    ['kling-image-3-omni', 'kling-v3-omni', 'omni-image'],
])('%s uses the correct create and query endpoints', async (modelId, wireId, endpoint) => {
    vi.mocked(httpFetch)
        .mockResolvedValueOnce(Response.json({ code: 0, data: { task_id: 'task' } }))
        .mockResolvedValueOnce(
            Response.json({
                code: 0,
                data: { task_status: 'succeed', task_result: { images: [{ url }] } },
            }),
        )
    await runGeneration(modelRequest(modelId, { references: [referenceImage()] }))
    expect(vi.mocked(httpFetch).mock.calls[0]?.[0]).toContain(`/v1/images/${endpoint}`)
    expect(vi.mocked(httpFetch).mock.calls[1]?.[0]).toContain(`/v1/images/${endpoint}/task`)
    expect(vi.mocked(httpFetch).mock.calls[0]?.[1]?.json).toMatchObject({
        model_name: wireId,
        ...(modelId.endsWith('omni')
            ? { image_list: [{ image: btoa('reference') }] }
            : { image: btoa('reference') }),
    })
})

test('Ideogram 4.5 sends source files, size, count and quality as multipart', async () => {
    vi.mocked(httpFetch).mockResolvedValueOnce(Response.json({ data: [{ url }] }))
    await runGeneration(
        modelRequest('ideogram-v4-5', {
            resolution: '2K',
            quality: 'high',
            references: [referenceImage()],
        }),
    )
    const [address, options] = vi.mocked(httpFetch).mock.calls[0] ?? []
    expect(address).toBe('https://api.ideogram.ai/v2/image/generate/ideogram-4-5')
    expect(options?.form?.get('size')).toBe('2048x2048')
    expect(options?.form?.get('quality')).toBe('high')
    expect(options?.form?.get('num_images')).toBe('1')
    expect(options?.form?.get('images')).toBeInstanceOf(File)
    expect(options?.form?.has('rendering_speed')).toBe(false)
})

test.each([
    ['seedream-5-flash', 'dola-seedream-5-0-flash-260915'],
    ['recraft-v4-1-pro', 'recraftv4_1_pro'],
    ['recraft-v4-1-flash', 'recraftv4_1_flash'],
    ['recraft-v4-1-flash-v2', 'recraftv4_1_flash_v2'],
])('%s sends its provider model ID and decodes the image', async (modelId, wireId) => {
    vi.mocked(httpFetch).mockResolvedValueOnce(Response.json({ data: [{ b64_json: b64 }] }))
    const images = await runGeneration(modelRequest(modelId))
    expect(await images[0]?.text()).toBe('image')
    expect(vi.mocked(httpFetch).mock.calls[0]?.[1]?.json).toMatchObject({ model: wireId })
})

test('Runway Image Turbo creates a task with its own model', async () => {
    vi.mocked(httpFetch)
        .mockResolvedValueOnce(Response.json({ id: 'task' }))
        .mockResolvedValueOnce(Response.json({ status: 'SUCCEEDED', output: [url] }))
    await runGeneration(modelRequest('gen-4-image-turbo'))
    expect(vi.mocked(httpFetch).mock.calls[0]?.[1]?.json).toMatchObject({
        model: 'gen4_image_turbo',
    })
    expect(httpFetch).toHaveBeenLastCalledWith(url, {})
})

test('Grok edits retain all five supported source images', async () => {
    vi.mocked(httpFetch).mockResolvedValueOnce(Response.json({ data: [{ b64_json: b64 }] }))
    await runGeneration(
        modelRequest('grok-imagine-image-2', {
            references: Array.from({ length: 5 }, referenceImage),
        }),
    )
    expect(vi.mocked(httpFetch).mock.calls[0]?.[1]?.json).toMatchObject({
        images: Array.from({ length: 5 }, () => ({ url: expect.any(String), type: 'image_url' })),
    })
})

test.each([
    ['minimax-h3-image', 'MiniMax-H3-Image'],
    ['minimax-h3-image-highspeed', 'MiniMax-H3-Image-Highspeed'],
])('%s generates from a prompt and downloads every returned image', async (modelId, wireId) => {
    vi.mocked(httpFetch).mockResolvedValueOnce(
        Response.json({ data: [{ url }, { error: { message: 'withheld' } }, { url }] }),
    )
    const images = await runGeneration(
        modelRequest(modelId, { count: 3, ratio: '16:9', resolution: '4K' }),
    )
    expect(images).toHaveLength(2)
    expect(httpFetch).toHaveBeenNthCalledWith(1, 'https://api.minimax.io/v1/images/generations', {
        headers: { Authorization: 'Bearer test-key' },
        json: {
            model: wireId,
            prompt: 'A lighthouse',
            aspect_ratio: '16:9',
            area: '4K',
            n: 3,
            response_format: 'url',
        },
    })
    expect(httpFetch).toHaveBeenLastCalledWith(url, {})
})

test('MiniMax H3 Image edits with up to sixteen references', async () => {
    vi.mocked(httpFetch).mockResolvedValueOnce(Response.json({ data: [{ url }] }))
    await runGeneration(
        modelRequest('minimax-h3-image', {
            references: Array.from({ length: 17 }, referenceImage),
        }),
    )
    expect(vi.mocked(httpFetch).mock.calls[0]?.[0]).toBe('https://api.minimax.io/v1/images/edits')
    expect(vi.mocked(httpFetch).mock.calls[0]?.[1]?.json).toMatchObject({
        images: Array.from({ length: 16 }, () => ({
            image_url: `data:image/png;base64,${btoa('reference')}`,
        })),
    })
})

test('MiniMax H3 Image reports a moderation block', async () => {
    vi.mocked(httpFetch).mockResolvedValueOnce(Response.json({}, { status: 422 }))
    await expect(runGeneration(modelRequest('minimax-h3-image'))).rejects.toThrow(/content rules/u)
})

test('MiniMax H3 Image refuses references over its 64 MB body limit before sending', async () => {
    const large = new File([new Uint8Array(16 * 1024 * 1024)], 'large.png', { type: 'image/png' })
    await expect(
        runGeneration(modelRequest('minimax-h3-image', { references: [large, large, large] })),
    ).rejects.toThrow(/64 MB/u)
    expect(httpFetch).not.toHaveBeenCalled()
})
