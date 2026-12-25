import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { bestOffer, defaultModel } from '../packages/ui/src/features/create/catalog'
import * as gallery from '../packages/ui/src/features/gallery/creations-db'
import * as engine from '../packages/ui/src/features/generate/engine'
import { useGeneration } from '../packages/ui/src/features/generate/generation-context'
import { listPendingRuns } from '../packages/ui/src/features/generate/pending-runs'
import { useKeys } from '../packages/ui/src/features/keys/keys-context'
import { useNotifications } from '../packages/ui/src/features/notifications/notifications-context'
import { closeApp, openStores, run, vaultWith } from './app'

/** Results that a full disk keeps out of the gallery. */

const useStores = () => ({
    generation: useGeneration(),
    keys: useKeys(),
    notifications: useNotifications().notifications,
})

const open = () => openStores(useStores, { vault: vaultWith([]) })

function runOf(kind: 'image' | 'video') {
    const model = defaultModel(kind)

    return {
        ...bestOffer(model, new Set()),
        prompt: 'A lighthouse',
        settings: {
            modelId: model.id,
            aspectRatio: model.aspectRatios[0],
            resolution: model.resolutions[0],
            quality: 'medium',
            outputCount: 1,
            durationSeconds: 5,
        },
        references: [],
    } as const
}

beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(gallery, 'saveCreations').mockRejectedValueOnce(
        new DOMException('Full', 'QuotaExceededError'),
    )
})

afterEach(closeApp)

test('a clip keeps its ticket for the next start and does not land twice in this one', async () => {
    const maker = vi.spyOn(engine, 'runGeneration').mockImplementation(async (request) => {
        request.onAccepted?.('ticket')
        // The ticket is written down long before a clip is done. Reading waits for that.
        await listPendingRuns()

        return [new Blob(['clip'], { type: 'video/mp4' })]
    })
    const app = await open()
    const clip = runOf('video')
    await run(() => app().generation.start(clip))

    expect(app().notifications).toMatchObject([
        { title: 'Not saved to your gallery', body: 'The video comes back when you reopen Umber.' },
    ])
    expect(await listPendingRuns()).toMatchObject([{ ticket: 'ticket' }])

    await run(() => app().keys.connect(clip.via, { apiKey: 'newer' }))
    expect(maker).toHaveBeenCalledTimes(1)
    expect(app().generation.jobs).toMatchObject([{ status: 'done' }])
})

test('a picture is gone after a restart, so the notice says to save it', async () => {
    vi.spyOn(engine, 'runGeneration').mockResolvedValue([new Blob(['png'], { type: 'image/png' })])
    const app = await open()
    await run(() => app().generation.start(runOf('image')))

    expect(app().notifications).toMatchObject([
        {
            title: 'Not saved to your gallery',
            body: 'Save what you want to keep before you close Umber.',
        },
    ])
})

test('a run that was erased while it worked is not missed', async () => {
    const app = await open()
    vi.spyOn(engine, 'runGeneration').mockImplementation(() => {
        app().generation.clear()

        return Promise.resolve([new Blob(['png'], { type: 'image/png' })])
    })
    await run(() => app().generation.start(runOf('image')))

    expect(app().notifications).toEqual([])
})
