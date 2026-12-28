import { afterEach, beforeEach, expect, test, vi } from 'vitest'

// Reached by path rather than through `@umber/ui`: the generation store is an
// internal of the create flow, not part of the package's public surface.
import { bestOffer, defaultModel } from '../packages/ui/src/features/create/catalog'
import type { RunSettings } from '../packages/ui/src/features/create/settings/schema'
import { GenerationError } from '../packages/ui/src/features/generate/errors'
import { useGeneration } from '../packages/ui/src/features/generate/generation-context'
import { useNotifications } from '../packages/ui/src/features/notifications/notifications-context'
import { closeApp, openStores, run, vaultWith } from './app'
import { deliver, refuse } from './fake-engine'

/**
 * Several runs at once: starting one never waits on the one before it, results
 * may land in any order, and each run settles into its own place.
 */

vi.mock('../packages/ui/src/features/generate/engine', () => import('./fake-engine'))

const MODEL = defaultModel('image')

const SETTINGS: RunSettings = {
    modelId: MODEL.id,
    aspectRatio: MODEL.aspectRatios[0],
    resolution: MODEL.resolutions[0],
    quality: 'medium',
    outputCount: 1,
    durationSeconds: 4,
}

const useStores = () => ({
    generation: useGeneration(),
    notifications: useNotifications().notifications,
})

let umber: () => ReturnType<typeof useStores>

const start = (prompt: string, outputCount = 1) =>
    run(() => {
        void umber().generation.start({
            prompt,
            ...bestOffer(MODEL, new Set()),
            settings: { ...SETTINGS, outputCount },
            references: [],
        })
    })

/** Hands a run its pictures. The gallery has them before it counts as done. */
async function finish(prompt: string, images = 1) {
    await run(() => deliver(prompt, images))

    expect(
        umber().generation.jobs.some((job) => job.prompt === prompt && job.status === 'done'),
    ).toBe(true)
}

beforeEach(async () => {
    umber = await openStores(useStores, { vault: vaultWith(['openai']) })
})

afterEach(closeApp)

test('a second run starts while the first is still rendering', async () => {
    await start('a lighthouse')
    await start('a harbour')

    expect(umber().generation.jobs.map((job) => job.prompt)).toEqual(['a lighthouse', 'a harbour'])
    expect(umber().generation.running).toBe(2)
})

test('runs settle into their own place, whatever order they land in', async () => {
    await start('a lighthouse')
    await start('a harbour')

    await finish('a harbour')

    expect(umber().generation.jobs.map((job) => job.status)).toEqual(['running', 'done'])
    expect(umber().generation.running).toBe(1)

    await finish('a lighthouse')

    expect(umber().generation.jobs.map((job) => job.status)).toEqual(['done', 'done'])
    expect(umber().generation.running).toBe(0)
})

test('a run that makes nothing leaves nothing behind and says why', async () => {
    await start('a lighthouse')
    await start('a harbour')

    await run(() =>
        refuse('a harbour', new GenerationError('Recraft is having trouble on their end.')),
    )

    expect(umber().generation.jobs.map((job) => job.prompt)).toEqual(['a lighthouse'])
    expect(umber().notifications.map((notice) => notice.body)).toEqual([
        'Recraft is having trouble on their end. You did not pay.',
    ])
})

test('a failure nobody wrote a sentence for still reads as English', async () => {
    await start('a lighthouse')

    await run(() => refuse('a lighthouse', new TypeError('undefined is not a function')))

    expect(umber().notifications[0]?.body).toMatch(
        /^Something went wrong while generating\. Try again\. You may have paid /u,
    )
})

test('a run that makes some of what was asked keeps them and accounts for the rest', async () => {
    await start('a lighthouse', 2)
    await finish('a lighthouse', 1)

    const job = umber().generation.jobs[0]

    // The run stays, with the one picture that landed.
    expect(job?.status === 'done' ? job.outputs.length : 0).toBe(1)
    expect(job?.count).toBe(2)

    expect(umber().notifications[0]?.title).toBe('Nano Banana 3 made 1 of 2 pictures')
})
