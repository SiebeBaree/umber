// @vitest-environment node
import { afterEach, expect, test, vi } from 'vitest'

import { runGeneration } from '../packages/ui/src/features/generate/engine'
import { findKeyProvider } from '../packages/ui/src/features/keys/key-providers'
import { verifyConnection } from '../packages/ui/src/features/keys/verify-connection'
import { httpFetch } from '../packages/ui/src/lib/http'
import { modelRequest } from './model-request'

vi.mock('../packages/ui/src/lib/http', () => ({ httpFetch: vi.fn() }))

const ROOT = 'https://api.higgsfield.ai'
const FILE = 'https://results.example/file'
const credentials = { apiKey: 'secret', keyId: 'id' }
const headers = { Authorization: 'Key id:secret' }

const taken = { status: 'queued', request_id: 'run-1' }
const price = { usd: '0.094' }

/** Has Higgsfield give these answers, one per call. */
function answers(...bodies: readonly unknown[]) {
    for (const body of bodies) {
        vi.mocked(httpFetch).mockResolvedValueOnce(
            body instanceof Response ? body : Response.json(body),
        )
    }
}

afterEach(() => {
    vi.useRealTimers()
    vi.mocked(httpFetch).mockReset()
})

test('a picture is handed in, waited for, priced and downloaded', async () => {
    const onCharged = vi.fn<(usd: number) => void>()
    answers(
        taken,
        { status: 'in_progress' },
        { status: 'completed', images: [{ url: FILE }] },
        price,
        new Response('picture'),
    )

    vi.useFakeTimers()
    const run = runGeneration(
        modelRequest('soul-v2', { credentials, onCharged, ratio: '3:4', resolution: '1080p' }),
    )
    await vi.runAllTimersAsync()
    const [picture] = await run

    expect(await picture?.text()).toBe('picture')
    expect(onCharged.mock.calls).toEqual([[0.094]])

    const json = { prompt: 'A lighthouse', aspect_ratio: '3:4', resolution: '1080p' }
    const status = [`${ROOT}/requests/run-1/status`, { headers }]
    expect(vi.mocked(httpFetch).mock.calls).toEqual([
        [`${ROOT}/higgsfield-ai/soul/v2/standard`, { headers, json }],
        status,
        status,
        [`${ROOT}/estimate/higgsfield-ai/soul/v2/standard`, { headers, json }],
        [FILE, {}],
    ])
})

test('a video goes on from its ticket, without being handed in again', async () => {
    answers(
        { status: 'completed', video: { url: FILE } },
        // No price is no reason to lose the video.
        new Response(null, { status: 503 }),
        new Response('video'),
    )

    const [video] = await runGeneration(
        modelRequest('cinema-studio-4', { credentials, ticket: 'run-9' }),
    )

    expect(await video?.text()).toBe('video')
    expect(httpFetch).toHaveBeenNthCalledWith(1, `${ROOT}/requests/run-9/status`, { headers })
    expect(httpFetch).toHaveBeenNthCalledWith(2, `${ROOT}/estimate/higgsfield/cinema-studio/4.0`, {
        headers,
        json: { prompt: 'A lighthouse', aspect_ratio: '16:9', resolution: '720p', duration: 8 },
    })
})

test('a picture that is paid for does not wait for a price that never comes', async () => {
    const onCharged = vi.fn<(usd: number) => void>()
    answers(taken, { status: 'completed', images: [{ url: FILE }] })
    vi.mocked(httpFetch)
        .mockReturnValueOnce(new Promise(() => {}))
        .mockResolvedValueOnce(new Response('picture'))

    vi.useFakeTimers()
    const run = runGeneration(modelRequest('soul-v2', { credentials, onCharged }))
    await vi.runAllTimersAsync()

    expect(await (await run)[0]?.text()).toBe('picture')
    expect(onCharged).not.toHaveBeenCalled()
})

test.each([
    ['nsfw', 'content rules'],
    ['failed', 'could not make this one'],
])('a run that ends as %s has no price', async (status, told) => {
    const onCharged = vi.fn<(usd: number) => void>()
    answers(taken, { status })

    await expect(
        runGeneration(modelRequest('soul-cinema', { credentials, onCharged })),
    ).rejects.toThrow(told)
    expect(onCharged).not.toHaveBeenCalled()
})

test('an empty balance is told as that', async () => {
    answers(new Response(null, { status: 403 }))

    await expect(runGeneration(modelRequest('soul-v2', { credentials }))).rejects.toThrow(
        'balance is too low',
    )
})

test('a key is checked with both of its parts', async () => {
    const provider = findKeyProvider('higgsfield')

    await expect(verifyConnection(provider, { apiKey: 'secret', keyId: '' })).resolves.toEqual({
        ok: false,
        message: 'Higgsfield also needs the key ID.',
    })
    expect(httpFetch).not.toHaveBeenCalled()

    answers(new Response(null, { status: 401 }), [])
    await expect(verifyConnection(provider, credentials)).resolves.toMatchObject({ ok: false })
    await expect(verifyConnection(provider, credentials)).resolves.toEqual({ ok: true })
    expect(httpFetch).toHaveBeenLastCalledWith(`${ROOT}/v1/text2image/soul-styles/v2`, { headers })
})
