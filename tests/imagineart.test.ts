// @vitest-environment node
import { beforeEach, expect, test, vi } from 'vitest'

import { runGeneration } from '../packages/ui/src/features/generate/engine'
import { verifyImagineArtKey } from '../packages/ui/src/features/generate/imagineart'
import { httpFetch } from '../packages/ui/src/lib/http'
import { modelRequest } from './model-request'

vi.mock('../packages/ui/src/lib/http', () => ({ httpFetch: vi.fn() }))
const url = 'https://results.example/image.png'

beforeEach(() => {
    vi.mocked(httpFetch).mockReset()
})

test('imagineart-2-0 submits, polls and downloads the finished image', async () => {
    vi.mocked(httpFetch)
        .mockResolvedValueOnce(
            Response.json({ data: { id: 'gen-1', status: 'pending' } }, { status: 202 }),
        )
        .mockResolvedValueOnce(
            Response.json({ data: { id: 'gen-1', status: 'completed', images: [{ url }] } }),
        )
        .mockResolvedValueOnce(new Response('image'))

    const images = await runGeneration(modelRequest('imagineart-2-0', { ratio: '16:9' }))

    expect(await images[0]?.text()).toBe('image')
    expect(httpFetch).toHaveBeenNthCalledWith(1, 'https://api.imagine.art/v1/image/generate', {
        headers: { Authorization: 'Bearer test-key', Accept: 'application/json' },
        json: {
            model: 'imagineart-2.0',
            input: { prompt: 'A lighthouse', aspect_ratio: '16:9' },
        },
    })
    expect(httpFetch).toHaveBeenNthCalledWith(
        2,
        'https://api.imagine.art/v1/generations/gen-1/status',
        { headers: { Authorization: 'Bearer test-key', Accept: 'application/json' } },
    )
    expect(httpFetch).toHaveBeenLastCalledWith(url, {})
})

test('a failed ImagineArt job surfaces as a generation error', async () => {
    vi.mocked(httpFetch)
        .mockResolvedValueOnce(
            Response.json({ data: { id: 'gen-2', status: 'pending' } }, { status: 202 }),
        )
        .mockResolvedValueOnce(Response.json({ data: { id: 'gen-2', status: 'failed' } }))

    await expect(runGeneration(modelRequest('imagineart-2-0'))).rejects.toThrow(
        'ImagineArt could not make this one.',
    )
})

test('an over-long prompt is refused before anything is submitted', async () => {
    await expect(
        runGeneration(modelRequest('imagineart-2-0', { prompt: 'x'.repeat(2001) })),
    ).rejects.toThrow('capped at 2,000 characters')
    expect(httpFetch).not.toHaveBeenCalled()
})

test('key verification rejects a key ImagineArt refuses', async () => {
    vi.mocked(httpFetch).mockResolvedValueOnce(new Response(null, { status: 401 }))

    await expect(verifyImagineArtKey('bad-key')).resolves.toMatchObject({ ok: false })
    expect(httpFetch).toHaveBeenCalledWith('https://api.imagine.art/v1/models?limit=1', {
        headers: { Authorization: 'Bearer bad-key' },
    })
})

test('a prompt of 2,000 astral characters is not refused for its UTF-16 length', async () => {
    vi.mocked(httpFetch)
        .mockResolvedValueOnce(
            Response.json({ data: { id: 'gen-3', status: 'pending' } }, { status: 202 }),
        )
        .mockResolvedValueOnce(
            Response.json({ data: { id: 'gen-3', status: 'completed', images: [{ url }] } }),
        )
        .mockResolvedValueOnce(new Response('image'))

    const images = await runGeneration(
        modelRequest('imagineart-2-0', { prompt: '🎨'.repeat(2000) }),
    )

    expect(await images[0]?.text()).toBe('image')
    expect(httpFetch).toHaveBeenCalledTimes(3)
})
