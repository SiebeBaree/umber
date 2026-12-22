/* oxlint-disable import/max-dependencies -- A run crosses the engine, the gallery, the keys and the notices. */
import { act, type ComponentProps } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, test, vi } from 'vitest'

import { AppProviders } from '../packages/ui/src/app-providers'
import { bestOffer, defaultModel } from '../packages/ui/src/features/create/catalog'
import * as gallery from '../packages/ui/src/features/gallery/creations-db'
import * as engine from '../packages/ui/src/features/generate/engine'
import { useGeneration } from '../packages/ui/src/features/generate/generation-context'
import { listPendingRuns } from '../packages/ui/src/features/generate/pending-runs'
import { useKeys } from '../packages/ui/src/features/keys/keys-context'
import { useNotifications } from '../packages/ui/src/features/notifications/notifications-context'

/** Results that a full disk keeps out of the gallery. */

const vault = {
    list: () => Promise.resolve([]),
    save: ({ keyTail, providerId }) => Promise.resolve({ providerId, keyTail, addedAt: '' }),
    remove: () => Promise.resolve(),
    credentials: () => Promise.resolve({ apiKey: 'test-key' }),
} satisfies ComponentProps<typeof AppProviders>['vault']

function useStores() {
    const { notifications } = useNotifications()

    return { generation: useGeneration(), keys: useKeys(), notifications }
}

/** Starts Umber and hands its stores to the test. */
function mount() {
    const store: { current?: ReturnType<typeof useStores> } = {}

    function Probe() {
        store.current = useStores()

        return null
    }

    act(() => {
        createRoot(document.createElement('div')).render(
            <AppProviders host={undefined} mcp={undefined} updates={undefined} vault={vault}>
                <Probe />
            </AppProviders>,
        )
    })

    return () => {
        if (store.current === undefined) throw new Error('the probe never mounted')

        return store.current
    }
}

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

declare global {
    var IS_REACT_ACT_ENVIRONMENT: boolean
}

beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    URL.createObjectURL = () => 'blob:result'
    URL.revokeObjectURL = () => null
    vi.restoreAllMocks()
    vi.spyOn(gallery, 'saveCreations').mockRejectedValueOnce(
        new DOMException('Full', 'QuotaExceededError'),
    )
})

test('a clip keeps its ticket for the next start and does not land twice in this one', async () => {
    const maker = vi.spyOn(engine, 'runGeneration').mockImplementation(async (request) => {
        request.onAccepted?.('ticket')
        // The ticket is written down long before a clip is done.
        await new Promise((resolve) => {
            setTimeout(resolve, 0)
        })

        return [new Blob(['clip'], { type: 'video/mp4' })]
    })
    const app = mount()
    const run = runOf('video')
    await act(() => app().generation.start(run))

    expect(app().notifications).toMatchObject([
        { title: 'Not saved to your gallery', body: 'The clip comes back when you reopen Umber.' },
    ])
    expect(await listPendingRuns()).toMatchObject([{ ticket: 'ticket' }])

    await act(() => app().keys.connect(run.via, { apiKey: 'newer' }))
    expect(maker).toHaveBeenCalledTimes(1)
    expect(app().generation.jobs).toMatchObject([{ status: 'done' }])
})

test('a picture is gone after a restart, so the notice says to download it', async () => {
    vi.spyOn(engine, 'runGeneration').mockResolvedValue([new Blob(['png'], { type: 'image/png' })])
    const app = mount()
    await act(() => app().generation.start(runOf('image')))

    expect(app().notifications).toMatchObject([
        {
            title: 'Not saved to your gallery',
            body: 'Download what you want to keep before you close Umber.',
        },
    ])
})

test('a run that was erased while it worked is not missed', async () => {
    const app = mount()
    vi.spyOn(engine, 'runGeneration').mockImplementation(() => {
        app().generation.clear()

        return Promise.resolve([new Blob(['png'], { type: 'image/png' })])
    })
    await act(() => app().generation.start(runOf('image')))

    expect(app().notifications).toEqual([])
})
