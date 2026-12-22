// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { runGeneration } from '../packages/ui/src/features/generate/engine'
import { httpFetch } from '../packages/ui/src/lib/http'
import { modelRequest } from './model-request'

vi.mock('../packages/ui/src/lib/http', () => ({ httpFetch: vi.fn() }))

/*
 * Makers that make a whole run in one request and answer with a link per image.
 * All of them are paid for by then, so one bad link never costs the others.
 */

const LINKS = ['one', 'two', 'three'].map((name) => `https://results.example/${name}`)
const [, BAD_LINK] = LINKS
const kling = { code: 0, data: { id: 'a', task_id: 'a' } }

/** Per model: what the maker answers before the downloads start. */
const MAKERS: readonly (readonly [string, readonly unknown[]])[] = [
    ['minimax-h3-image', [{ data: LINKS.map((url) => ({ url })) }]],
    ['ideogram-v3', [{ data: LINKS.map((url) => ({ url })) }]],
    [
        'qwen-image-3',
        [{ output: { choices: [{ message: { content: LINKS.map((image) => ({ image })) } }] } }],
    ],
    [
        'kling-image-3',
        [
            kling,
            {
                code: 0,
                data: {
                    task_status: 'succeed',
                    task_result: { images: LINKS.map((url) => ({ url })) },
                },
            },
        ],
    ],
    [
        'kling-image-4',
        [
            kling,
            {
                code: 0,
                data: [
                    { status: 'succeeded', outputs: LINKS.map((url) => ({ type: 'image', url })) },
                ],
            },
        ],
    ],
]

/** Plays a maker whose second link answers with each of `answers` in turn, and then with the image. */
function play(before: readonly unknown[], answers: readonly number[]) {
    const waiting = [...before]
    const statuses = [...answers]
    vi.mocked(httpFetch).mockImplementation((url) => {
        if (!LINKS.includes(url)) return Promise.resolve(Response.json(waiting.shift()))
        const status = url === BAD_LINK ? statuses.shift() : undefined

        return Promise.resolve(
            status === undefined ? new Response('image') : new Response(null, { status }),
        )
    })
}

/** Runs it without waiting out the pauses between two tries. */
async function run(modelId: string) {
    const failures: (readonly [message: string, charged: string])[] = []
    const blobs = runGeneration(
        modelRequest(modelId, {
            count: 3,
            onAttemptFailed: (...failure) => failures.push(failure),
        }),
    )
    await vi.runAllTimersAsync()

    return { blobs: await blobs, failures }
}

beforeEach(() => {
    vi.useFakeTimers()
})

afterEach(() => {
    vi.useRealTimers()
})

test.each(MAKERS)('%s keeps the images that did download', async (modelId, before) => {
    play(before, [404])
    const { blobs, failures } = await run(modelId)

    expect(blobs).toHaveLength(2)
    expect(failures).toEqual([[expect.stringContaining('could not download'), 'maybe']])
})

test('a link that is busy for a moment is tried again', async () => {
    const [[modelId, before] = ['', []]] = MAKERS
    play(before, [503, 503])

    expect(await run(modelId)).toMatchObject({ blobs: { length: 3 }, failures: [] })
})
