// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { runGeneration } from '../packages/ui/src/features/generate/engine'
import { verifyGoogleKey } from '../packages/ui/src/features/generate/google-api'
import { httpFetch } from '../packages/ui/src/lib/http'
import { modelRequest } from './model-request'

vi.mock('../packages/ui/src/lib/http', () => ({ httpFetch: vi.fn() }))

const refused = () => Response.json({ error: { status: 'UNAUTHENTICATED' } }, { status: 401 })
const image = () =>
    Response.json({ steps: [{ content: [{ type: 'image', data: btoa('image') }] }] })

beforeEach(() => {
    vi.useFakeTimers()
    vi.mocked(httpFetch).mockReset()
})

afterEach(() => {
    vi.useRealTimers()
})

test('a new key that Google is still switching on is accepted once it works', async () => {
    vi.mocked(httpFetch)
        .mockResolvedValueOnce(refused())
        .mockResolvedValueOnce(refused())
        .mockResolvedValueOnce(Response.json({ models: [] }))
    const check = verifyGoogleKey('AQ.new')
    await vi.advanceTimersByTimeAsync(10_000)
    await expect(check).resolves.toEqual({ ok: true })
})

test('a key Google keeps refusing gets a clear answer after 70 seconds', async () => {
    vi.mocked(httpFetch).mockImplementation(() => Promise.resolve(refused()))
    const settled = vi.fn<(verdict: unknown) => void>()
    void verifyGoogleKey('AQ.wrong').then(settled)
    await vi.advanceTimersByTimeAsync(69_000)
    expect(settled).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(2000)
    expect(settled).toHaveBeenCalledWith({
        ok: false,
        message: expect.stringContaining('AQ. or AIza'),
    })
})

test('a key that is wrong rather than new is refused at once', async () => {
    vi.mocked(httpFetch).mockResolvedValueOnce(
        Response.json({ error: { message: 'API key not valid.' } }, { status: 400 }),
    )
    await expect(verifyGoogleKey('AIza-wrong')).resolves.toMatchObject({ ok: false })
    expect(httpFetch).toHaveBeenCalledTimes(1)
})

test('the first picture on a new key waits for it too, an old key does not', async () => {
    vi.mocked(httpFetch).mockResolvedValueOnce(Response.json({ models: [] }))
    await verifyGoogleKey('AQ.fresh')

    vi.mocked(httpFetch).mockResolvedValueOnce(refused()).mockResolvedValueOnce(image())
    const request = modelRequest('nano-banana-3', { credentials: { apiKey: 'AQ.fresh' } })
    const run = runGeneration(request)
    await vi.advanceTimersByTimeAsync(5000)
    await expect(run).resolves.toHaveLength(1)

    await vi.advanceTimersByTimeAsync(3 * 60_000)
    vi.mocked(httpFetch).mockResolvedValueOnce(refused())
    await expect(runGeneration(request)).rejects.toThrow('Check it in Settings')
})

const FREE_QUOTA =
    'Quota exceeded for metric: generate_content_free_tier_requests, limit: 0, model: gemini-3-pro-image'

test.each([
    [FREE_QUOTA, 'makes no pictures with this key yet. Turn on billing in Google AI Studio.'],
    ['Resource has been exhausted, GenerateRequestsPerMinute-PaidTier3', 'Wait a minute'],
])('a full quota on an image: %s', async (message, sentence) => {
    vi.mocked(httpFetch).mockResolvedValueOnce(
        Response.json({ error: { code: 429, message } }, { status: 429 }),
    )
    await expect(runGeneration(modelRequest('nano-banana-pro'))).rejects.toThrow(sentence)
})

test('a video finds out about its quota only after Google took it', async () => {
    vi.mocked(httpFetch)
        .mockResolvedValueOnce(Response.json({ id: 'v1_a', status: 'in_progress' }))
        .mockResolvedValueOnce(
            Response.json({
                status: 'failed',
                errors: [{ code: 'RESOURCE_EXHAUSTED', message: FREE_QUOTA }],
            }),
        )
    await expect(runGeneration(modelRequest('gemini-omni-flash'))).rejects.toThrow(
        'makes no video with this key yet',
    )
})
