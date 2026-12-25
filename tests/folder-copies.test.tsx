import type { Host, KeyVault } from '@umber/ui'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, test, vi } from 'vitest'

import { AppProviders } from '../packages/ui/src/app-providers'
import { bestOffer, defaultModel } from '../packages/ui/src/features/create/catalog'
import { listCreations } from '../packages/ui/src/features/gallery/creations-db'
import type { EngineRequest } from '../packages/ui/src/features/generate/engine'
import {
    useGeneration,
    type GenerationApi,
} from '../packages/ui/src/features/generate/generation-context'
import {
    useNotifications,
    type NotificationsApi,
} from '../packages/ui/src/features/notifications/notifications-context'

/** What a landed run does with the shell: a copy in the folder, and no reason to hold up a quit. */

const engine = vi.hoisted(() => ({ run: vi.fn<(request: EngineRequest) => Promise<Blob[]>>() }))
vi.mock('../packages/ui/src/features/generate/engine', () => ({ runGeneration: engine.run }))

const vault: KeyVault = {
    list: () => Promise.resolve([{ providerId: 'openai', keyTail: '1234', addedAt: '' }]),
    save: () => Promise.reject(new Error('the test never connects a key')),
    remove: () => Promise.resolve(),
    credentials: () => Promise.resolve({ apiKey: 'test-key' }),
}

const save = vi.fn<NonNullable<Host['library']>['save']>()
const folder = vi.fn<NonNullable<Host['library']>['folder']>()
const onRunsAtRisk = vi.fn<(count: number) => void>()
const host: Host = {
    onRunsAtRisk,
    library: {
        folder,
        chooseFolder: () => Promise.resolve('~/Pictures/Umber'),
        openFolder: () => Promise.resolve(),
        save,
        trash: () => Promise.resolve(),
        trashAll: () => Promise.resolve(),
        reveal: () => Promise.resolve(false),
    },
}

const stores: { generation?: GenerationApi; notices?: NotificationsApi } = {}

function Probe() {
    stores.generation = useGeneration()
    stores.notices = useNotifications()

    return null
}

const MODEL = defaultModel('image')

function request(prompt: string) {
    return {
        prompt,
        ...bestOffer(MODEL, new Set()),
        settings: {
            modelId: MODEL.id,
            aspectRatio: MODEL.aspectRatios[0],
            resolution: MODEL.resolutions[0],
            quality: 'medium',
            outputCount: 2,
            durationSeconds: 4,
        },
        references: [],
    } as const
}

/** A turn of the loop, for what a run starts and does not wait for. */
const settled = () =>
    new Promise((resolve) => {
        setTimeout(resolve, 0)
    })

async function run(prompt: string) {
    await act(async () => {
        expect(await stores.generation?.start(request(prompt))).toHaveProperty('records')
        await settled()
    })
}

declare global {
    var IS_REACT_ACT_ENVIRONMENT: boolean
}

beforeEach(async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    URL.createObjectURL = vi.fn(() => 'blob:umber')
    URL.revokeObjectURL = vi.fn()
    save.mockReset().mockResolvedValue()
    folder.mockReset().mockResolvedValue('~/Pictures/Umber')
    onRunsAtRisk.mockReset()
    engine.run.mockReset().mockResolvedValue([new Blob(['one']), new Blob(['two'])])

    await act(async () => {
        createRoot(document.createElement('div')).render(
            <AppProviders host={host} mcp={undefined} updates={undefined} vault={vault}>
                <Probe />
            </AppProviders>,
        )
        await settled()
    })
})

test('everything a run made is copied to the folder under its own id', async () => {
    await run('a lighthouse')

    const [job] = stores.generation?.jobs ?? []
    const ids = job?.status === 'done' ? job.outputs.map((output) => output.id) : []
    expect(save.mock.calls.map(([file]) => file.id)).toEqual(ids)
    const [file] = save.mock.calls[0] ?? []
    expect(new TextDecoder().decode(file?.bytes)).toBe('one')
    expect(file?.details).toMatchObject({ prompt: 'a lighthouse', modelId: MODEL.id })
    expect(stores.notices?.notifications).toEqual([])
})

test('a folder that cannot be written is reported once and never fails a run', async () => {
    save.mockRejectedValue(new Error('EACCES'))
    await run('a lighthouse')
    await run('a harbour')

    expect(stores.generation?.jobs.map(({ status }) => status)).toEqual(['done', 'done'])
    expect(stores.notices?.notifications.map(({ body }) => body)).toEqual([
        'Umber could not save to ~/Pictures/Umber.',
    ])

    // It worked in between, so the next failure is news again.
    save.mockResolvedValue()
    await run('a jetty')
    save.mockRejectedValue(new Error('EACCES'))
    await run('a pier')
    expect(stores.notices?.notifications).toHaveLength(2)
})

test('a folder that does not even say where it is still gets its report', async () => {
    save.mockRejectedValue(new Error('EACCES'))
    folder.mockRejectedValue(new Error('no answer'))
    await run('a lighthouse')

    expect(stores.notices?.notifications.map(({ body }) => body)).toEqual([
        'Umber could not save to your folder.',
    ])
})

test('a run still rendering when Erase all data clears the stage is never saved', async () => {
    const calls: ((pictures: Blob[]) => void)[] = []
    engine.run.mockImplementation(
        () =>
            new Promise((resolve) => {
                calls.push(resolve)
            }),
    )
    await act(async () => {
        void stores.generation?.start(request('an erased lighthouse'))
        await settled()
        stores.generation?.clear()
        calls[0]?.([new Blob(['one'])])
        await settled()
    })

    expect((await listCreations()).map(({ prompt }) => prompt)).not.toContain(
        'an erased lighthouse',
    )
    expect(save).not.toHaveBeenCalled()
})

test('a run is at risk until its provider has it on a ticket', async () => {
    const calls: EngineRequest[] = []
    engine.run.mockImplementation((call) => {
        calls.push(call)
        return new Promise(() => {})
    })
    await act(async () => {
        void stores.generation?.start(request('a harbour'))
        await settled()
    })
    expect(onRunsAtRisk).toHaveBeenLastCalledWith(1)

    await act(async () => {
        calls[0]?.onAccepted?.('ticket')
        await settled()
    })
    expect(onRunsAtRisk).toHaveBeenLastCalledWith(0)
})
