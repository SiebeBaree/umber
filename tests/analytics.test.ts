// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { Analytics } from '../apps/desktop/src/main/analytics'
import { parseAnalyticsEvent } from '../packages/ui/src/features/analytics/contract'
import { IMAGE_MODELS, VIDEO_MODELS } from '../packages/ui/src/features/create/catalog'

const post = vi.fn<(url: string, body: string) => Promise<{ ok: boolean }>>()
let folder = ''

interface Sent {
    readonly event: string
    readonly distinct_id: string
    readonly uuid: string
}

const sent = () =>
    post.mock.calls.map(([, body]) => (JSON.parse(body) as { batch: readonly Sent[] }).batch)
const file = () => join(folder, 'analytics.json')
const saved = async (): Promise<unknown> => JSON.parse(await readFile(file(), 'utf8'))

async function open(version = '1.0.0') {
    const analytics = new Analytics({ path: file(), key: 'phc', version, os: 'macos', post })
    await analytics.start()

    return analytics
}

beforeEach(async () => {
    post.mockReset().mockResolvedValue({ ok: true })
    folder = await mkdtemp(join(tmpdir(), 'umber-analytics-'))
})

afterEach(() => rm(folder, { recursive: true }))

test('it is on from the first start, under the same random ID every time', async () => {
    const first = await open()
    expect(first.isOn).toBe(true)
    first.track({ event: 'page_viewed', page: 'gallery' })
    await first.send()
    await (await open('1.1.0')).send()

    const events = sent().flat()
    expect(events.map(({ event }) => event)).toEqual([
        'app_opened',
        'page_viewed',
        'app_opened',
        'update_installed',
    ])
    expect(new Set(events.map((event) => event.distinct_id)).size).toBe(1)
})

test('off sends nothing, drops what was waiting and stays off', async () => {
    const analytics = await open()
    await analytics.setOn(false)
    analytics.track({ event: 'page_viewed', page: 'gallery' })
    await analytics.send()
    const next = await open()
    await next.send()

    expect(next.isOn).toBe(false)
    expect(post).not.toHaveBeenCalled()
    expect(await saved()).toMatchObject({ on: false, id: null })
})

test('a choice that cannot be read counts as off', async () => {
    await writeFile(file(), '{"on":')
    expect((await open()).isOn).toBe(false)
})

test('what could not be sent goes along later, once', async () => {
    const analytics = await open()
    post.mockRejectedValueOnce(new Error('offline'))
    await analytics.send()
    await analytics.send()
    await analytics.send()

    const [failed, again, ...more] = sent()
    expect(again).toEqual(failed)
    expect(more).toEqual([])
})

test('erasing everything goes on under another ID', async () => {
    const analytics = await open()
    await analytics.send()
    await analytics.forget()
    analytics.track({ event: 'page_viewed', page: 'new' })
    await analytics.send()

    const [[before] = [], [after] = []] = sent()
    expect(after?.distinct_id).not.toBe(before?.distinct_id)
    expect(analytics.isOn).toBe(true)
})

test('nothing but the events on the list gets through, and no words in them', async () => {
    const analytics = await open()
    const refused = [
        { event: 'prompt_sent', prompt: 'a fox' },
        { event: 'page_viewed', page: 'gallery', prompt: 'a fox' },
        { event: 'page_viewed', page: 'a fox in the snow' },
    ]

    for (const event of refused) {
        expect(() => analytics.track(event)).toThrow()
    }
})

test('every model fits what may be sent of a run', () => {
    for (const { id, kind, provider } of [...IMAGE_MODELS, ...VIDEO_MODELS]) {
        const event = {
            event: 'run_finished',
            model: id,
            seller: provider,
            kind,
            ended: 'made',
        } as const
        expect(parseAnalyticsEvent(event)).toEqual(event)
    }
})
