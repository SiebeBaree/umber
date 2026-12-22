import type { KeyVault } from '@umber/ui'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, test, vi } from 'vitest'

import { AppProviders } from '../packages/ui/src/app-providers'
import { bestOffer, defaultModel } from '../packages/ui/src/features/create/catalog'
import { runGeneration } from '../packages/ui/src/features/generate/engine'
import { newJob } from '../packages/ui/src/features/generate/job'
import { savePendingRun } from '../packages/ui/src/features/generate/pending-runs'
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

const vault: KeyVault = {
    list: () => Promise.resolve([]),
    save: ({ keyTail, providerId }) =>
        Promise.resolve({ providerId, keyTail, addedAt: new Date().toISOString() }),
    remove: () => Promise.resolve(),
    credentials: () => Promise.resolve({ apiKey: 'test-key' }),
}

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
    vi.mocked(runGeneration).mockReturnValue(new Promise(() => {}))
})

test('a clip is picked up once a key that pays for it is connected, and only once', async () => {
    await savePendingRun({ id: JOB.id, job: JOB, ticket: 'ticket' })
    act(() => {
        createRoot(document.createElement('div')).render(
            <AppProviders host={undefined} mcp={undefined} updates={undefined} vault={vault}>
                <Probe />
            </AppProviders>,
        )
    })
    await settled()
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
