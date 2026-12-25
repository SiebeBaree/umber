/* eslint-disable import/max-dependencies -- A clip crosses the keys, the engine, the gallery and its ticket. */
import { act, type ComponentProps } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, test, vi } from 'vitest'

import { AppProviders } from '../packages/ui/src/app-providers'
import { bestOffer, defaultModel } from '../packages/ui/src/features/create/catalog'
import { listUsage } from '../packages/ui/src/features/gallery/creations-db'
import { runGeneration } from '../packages/ui/src/features/generate/engine'
import { AccessError, LostTouchError } from '../packages/ui/src/features/generate/errors'
import { newJob } from '../packages/ui/src/features/generate/job'
import { listPendingRuns, savePendingRun } from '../packages/ui/src/features/generate/pending-runs'
import { useKeys, type KeysApi } from '../packages/ui/src/features/keys/keys-context'

/** A clip that was rendering when Umber quit, whose key is gone at the next start. */

vi.mock('../packages/ui/src/features/generate/engine', () => ({ runGeneration: vi.fn() }))

const MODEL = defaultModel('video')
const JOB = newJob({
    ...bestOffer(MODEL, new Set()),
    prompt: 'A lighthouse',
    settings: {
        modelId: MODEL.id,
        aspectRatio: MODEL.aspectRatios[0],
        resolution: MODEL.resolutions[0],
        quality: '',
        outputCount: 1,
        durationSeconds: 5,
    },
    references: [],
})

const vault = {
    list: () => Promise.resolve([]),
    save: ({ keyTail, providerId }) =>
        Promise.resolve({ providerId, keyTail, addedAt: new Date().toISOString() }),
    remove: () => Promise.resolve(),
    credentials: () => Promise.resolve({ apiKey: 'test-key' }),
} satisfies ComponentProps<typeof AppProviders>['vault']

const store: { keys?: KeysApi } = {}

function Probe() {
    store.keys = useKeys()

    return null
}

/** Lets the vault, the database and the run have their turn. */
const settled = () =>
    act(async () => {
        await new Promise((resolve) => {
            setTimeout(resolve, 0)
        })
    })

declare global {
    var IS_REACT_ACT_ENVIRONMENT: boolean
}

beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    vi.mocked(runGeneration)
        .mockReset()
        .mockReturnValue(new Promise(() => {}))
    URL.createObjectURL = () => 'blob:clip'
})

/** Starts Umber, with a clip that was still rendering when it quit. */
async function restart(job = JOB) {
    await savePendingRun({ id: job.id, job, ticket: 'ticket' })
    act(() => {
        createRoot(document.createElement('div')).render(
            <AppProviders host={undefined} mcp={undefined} updates={undefined} vault={vault}>
                <Probe />
            </AppProviders>,
        )
    })
    await settled()
}

test('a clip is picked up once a key that pays for it is connected, and only once', async () => {
    await restart()
    await act(() => store.keys?.connect('somebody-else', { apiKey: 'other' }))
    await settled()
    expect(runGeneration).not.toHaveBeenCalled()

    await act(() => store.keys?.connect(JOB.via, { apiKey: 'back' }))
    await settled()
    expect(vi.mocked(runGeneration).mock.calls).toMatchObject([[{ ticket: 'ticket' }]])

    // It is on its way already, so a newer key does not start it a second time.
    await act(() => store.keys?.connect(JOB.via, { apiKey: 'newer' }))
    await settled()
    expect(runGeneration).toHaveBeenCalledTimes(1)
})

test('a clip that was picked up again does not say how long it took', async () => {
    vi.mocked(runGeneration).mockResolvedValue([new Blob(['clip'], { type: 'video/mp4' })])
    await restart()
    await act(() => store.keys?.connect(JOB.via, { apiKey: 'back' }))
    await settled()

    // Umber was closed for part of it, and that is nothing the model did.
    expect(await listUsage()).toMatchObject([{ modelId: MODEL.id, generationMs: undefined }])
})

const DAY = 24 * 60 * 60_000

test.each([
    ['refuses the account', new AccessError('No credit left.')],
    ['cannot be reached', new LostTouchError('No answer.')],
])('a maker that %s is asked again for a week, and then the clip is over', async (_, error) => {
    vi.mocked(runGeneration).mockRejectedValue(error)
    const recent = { ...JOB, id: crypto.randomUUID(), startedAt: Date.now() - 6 * DAY }
    const old = { ...JOB, id: crypto.randomUUID(), startedAt: Date.now() - 8 * DAY }
    await savePendingRun({ id: old.id, job: old, ticket: 'old' })
    await restart(recent)
    await act(() => store.keys?.connect(JOB.via, { apiKey: 'back' }))
    await settled()

    const left = (await listPendingRuns()).map(({ id }) => id)
    expect(left).toContain(recent.id)
    expect(left).not.toContain(old.id)
    const usage = await listUsage()
    expect(usage.find(({ id }) => id === old.id)).toMatchObject({ failure: { charged: 'maybe' } })
    expect(usage.find(({ id }) => id === recent.id)).toBeUndefined()
})
