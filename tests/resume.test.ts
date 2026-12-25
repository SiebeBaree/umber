// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { runGeneration } from '../packages/ui/src/features/generate/engine'
import { AccessError, LostTouchError } from '../packages/ui/src/features/generate/errors'
import { httpFetch } from '../packages/ui/src/lib/http'
import { modelRequest } from './model-request'

vi.mock('../packages/ui/src/lib/http', () => ({ httpFetch: vi.fn() }))

const CLIP = 'https://results.example/clip.mp4'
const clip = () => new Response('clip', { headers: { 'Content-Type': 'video/mp4' } })

beforeEach(() => {
    vi.useFakeTimers()
    vi.mocked(httpFetch).mockReset()
})

afterEach(() => {
    vi.useRealTimers()
})

/** Per maker: the ticket it hands out, where it is asked about, and a finished answer. */
const MAKERS: readonly (readonly [string, string, string, unknown])[] = [
    [
        'gemini-omni-flash',
        'v1_a',
        '/interactions/v1_a',
        { status: 'completed', steps: [{ content: [{ type: 'video', uri: CLIP }] }] },
    ],
    [
        'flux-3-video',
        'https://api.us.bfl.ai/v1/get_result?id=a',
        'api.us.bfl.ai/v1/get_result?id=a',
        { status: 'Ready', result: { sample: CLIP } },
    ],
    [
        'kling-2-6',
        'videos/image2video/a',
        '/v1/videos/image2video/a',
        { code: 0, data: { task_status: 'succeed', task_result: { videos: [{ url: CLIP }] } } },
    ],
    [
        'kling-3-0',
        'a',
        '/tasks?task_ids=a',
        { code: 0, data: [{ status: 'succeeded', outputs: [{ type: 'video', url: CLIP }] }] },
    ],
    [
        'seedance-2-6',
        'a',
        '/contents/generations/tasks/a',
        { status: 'succeeded', content: { video_url: CLIP } },
    ],
    ['wan-3', 'a', '/tasks/a', { output: { task_status: 'SUCCEEDED', video_url: CLIP } }],
    ['gen-4-5', 'a', '/tasks/a', { status: 'SUCCEEDED', output: [CLIP] }],
    [
        'minimax-h3',
        'a',
        '/query/video_generation/a',
        { task: { status: 'succeeded', content: { url: CLIP } } },
    ],
    ['grok-imagine-video-1-5', 'a', '/videos/a', { status: 'done', video: { url: CLIP } }],
]

test.each(MAKERS)(
    '%s picks a clip up again without paying for it twice',
    async (modelId, ticket, address, finished) => {
        const onAccepted = vi.fn<(ticket?: string) => void>()
        vi.mocked(httpFetch)
            .mockResolvedValueOnce(Response.json(finished))
            .mockResolvedValueOnce(clip())
        const [blob] = await runGeneration(modelRequest(modelId, { ticket, onAccepted }))

        expect(blob?.type).toBe('video/mp4')
        expect(onAccepted).not.toHaveBeenCalled()
        expect(vi.mocked(httpFetch).mock.calls[0]?.[0]).toContain(address)
        // Every call was a question. A submit would carry a body.
        for (const [, init] of vi.mocked(httpFetch).mock.calls) {
            expect(init?.json).toBeUndefined()
        }
    },
)

test('the ticket is handed over once the maker took the job, before the first question', async () => {
    const order: string[] = []
    vi.mocked(httpFetch).mockImplementation((url, init) => {
        order.push(init?.json === undefined ? 'ask' : 'submit')
        if (init?.json !== undefined) {
            return Promise.resolve(Response.json({ request_id: 'a' }))
        }
        return Promise.resolve(
            url === CLIP ? clip() : Response.json({ status: 'done', video: { url: CLIP } }),
        )
    })
    await runGeneration(
        modelRequest('grok-imagine-video-1-5', {
            onAccepted: (ticket) => {
                order.push(`ticket ${ticket}`)
            },
        }),
    )
    expect(order).toEqual(['submit', 'ticket a', 'ask', 'ask'])
})

test('a refused submit hands over no ticket', async () => {
    const onAccepted = vi.fn<(ticket?: string) => void>()
    vi.mocked(httpFetch).mockResolvedValueOnce(Response.json({}, { status: 429 }))
    await expect(
        runGeneration(modelRequest('grok-imagine-video-1-5', { onAccepted })),
    ).rejects.toThrow('too many requests')
    expect(onAccepted).not.toHaveBeenCalled()
})

test('a dropped connection and a busy maker do not end the wait', async () => {
    vi.mocked(httpFetch)
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValueOnce(new Response(null, { status: 503 }))
        .mockResolvedValueOnce(Response.json({ base_resp: { status_code: 1002 } }))
        .mockResolvedValueOnce(
            Response.json({ task: { status: 'succeeded', content: { url: CLIP } } }),
        )
        .mockResolvedValueOnce(clip())
    const run = runGeneration(modelRequest('minimax-h3', { ticket: 'a' }))
    await vi.advanceTimersByTimeAsync(30_000)
    await expect(run).resolves.toHaveLength(1)
})

test('running out of patience and a failed download both keep the ticket', async () => {
    vi.mocked(httpFetch).mockRejectedValue(new Error('offline'))
    const waiting = expect(
        runGeneration(modelRequest('minimax-h3', { ticket: 'a' })),
    ).rejects.toBeInstanceOf(LostTouchError)
    await vi.advanceTimersByTimeAsync(16 * 60_000)
    await waiting

    vi.mocked(httpFetch)
        .mockReset()
        .mockResolvedValueOnce(Response.json({ status: 'done', video: { url: CLIP } }))
        .mockResolvedValue(new Response(null, { status: 502 }))
    const downloading = expect(
        runGeneration(modelRequest('grok-imagine-video-1-5', { ticket: 'a' })),
    ).rejects.toBeInstanceOf(LostTouchError)
    await vi.advanceTimersByTimeAsync(10_000)
    await downloading
})

/** How each maker refuses a key, or the account behind it, when it is asked about a job. */
test.each<[string, string, Response]>([
    ['gemini-omni-flash', '401', Response.json({}, { status: 401 })],
    [
        'gemini-omni-flash',
        'a bad key as 400',
        Response.json({ error: { message: 'API key not valid.' } }, { status: 400 }),
    ],
    ['gemini-omni-flash', 'no credit left', Response.json({}, { status: 402 })],
    ['flux-3-video', '403', Response.json({}, { status: 403 })],
    ['flux-3-video', 'no credit left', Response.json({}, { status: 402 })],
    ['kling-2-6', '401', Response.json({}, { status: 401 })],
    ['kling-3-0', '401', Response.json({}, { status: 401 })],
    ['seedance-2-6', '401', Response.json({}, { status: 401 })],
    ['wan-3', '401', Response.json({}, { status: 401 })],
    ['wan-3', '403', Response.json({}, { status: 403 })],
    ['gen-4-5', '401', Response.json({}, { status: 401 })],
    ['minimax-h3', '401', Response.json({}, { status: 401 })],
    ['minimax-h3', 'a bad key as 200', Response.json({ base_resp: { status_code: 1004 } })],
    ['minimax-h3', 'no credit left', Response.json({ base_resp: { status_code: 1008 } })],
    [
        'grok-imagine-video-1-5',
        'a bad key as 400',
        Response.json({ error: 'Incorrect API key provided: xai-***.' }, { status: 400 }),
    ],
    ['grok-imagine-video-1-5', 'no credit left', Response.json({}, { status: 403 })],
])('%s answering %s says nothing about the clip', async (modelId, _, refusal) => {
    vi.mocked(httpFetch).mockResolvedValueOnce(refusal)
    await expect(
        runGeneration(modelRequest(modelId, { ticket: 'https://api.bfl.ai/a' })),
    ).rejects.toBeInstanceOf(AccessError)
})

test.each(['kling-3-0', 'wan-3'])('%s needs a field that the key lacks', async (modelId) => {
    const run = runGeneration(modelRequest(modelId, { ticket: 'a', credentials: {} }))
    await expect(run).rejects.toBeInstanceOf(AccessError)
})

test('a job the maker has forgotten ends the run', async () => {
    vi.mocked(httpFetch).mockResolvedValueOnce(Response.json({}, { status: 404 }))
    const run = runGeneration(modelRequest('grok-imagine-video-1-5', { ticket: 'a' }))
    await expect(run).rejects.toThrow('xAI no longer has this one.')
    await expect(run).rejects.not.toBeInstanceOf(LostTouchError)
})

test('a Kling key pair signs every question anew, so a wait outlives a token', async () => {
    const rendering = { code: 0, data: { task_status: 'processing' } }
    const finished = {
        code: 0,
        data: { task_status: 'succeed', task_result: { videos: [{ url: CLIP }] } },
    }
    vi.mocked(httpFetch)
        .mockResolvedValueOnce(Response.json(rendering))
        .mockResolvedValueOnce(Response.json(finished))
        .mockResolvedValueOnce(clip())
    const run = runGeneration(
        modelRequest('kling-2-6', {
            ticket: 'videos/text2video/a',
            credentials: { accessKey: 'access', secretKey: 'secret' },
        }),
    )
    await vi.waitFor(() => {
        expect(httpFetch).toHaveBeenCalledTimes(1)
    })
    // The laptop slept for an hour. A token lives for thirty minutes.
    vi.setSystemTime(Date.now() + 60 * 60_000)
    await vi.advanceTimersByTimeAsync(5000)
    await vi.waitFor(() => {
        expect(httpFetch).toHaveBeenCalledTimes(3)
    })
    await run

    const authorization = vi.mocked(httpFetch).mock.calls[1]?.[1]?.headers?.['Authorization']
    const { exp } = JSON.parse(atob(authorization?.split('.')[1] ?? '')) as { exp: number }
    expect(exp * 1000).toBeGreaterThan(Date.now())
})
