import type { Host } from '@umber/ui'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { bestOffer, defaultModel } from '../packages/ui/src/features/create/catalog'
import {
    allCreations,
    patchCreations,
    saveCreations,
} from '../packages/ui/src/features/gallery/creations-db'
import type { EngineRequest } from '../packages/ui/src/features/generate/engine'
import { useGeneration } from '../packages/ui/src/features/generate/generation-context'
import { useNotifications } from '../packages/ui/src/features/notifications/notifications-context'
import { closeApp, openStores, record, run, vaultWith } from './app'

/** What goes to the folder by itself: what a run made, and at the start whatever never got there. */

const engine = vi.hoisted(() => ({ run: vi.fn<(request: EngineRequest) => Promise<Blob[]>>() }))
vi.mock('../packages/ui/src/features/generate/engine', () => ({ runGeneration: engine.run }))

const save = vi.fn<NonNullable<Host['library']>['save']>()
const trash = vi.fn<NonNullable<Host['library']>['trash']>()
const onRunsAtRisk = vi.fn<(count: number) => void>()
const host: Host = {
    onRunsAtRisk,
    library: {
        folder: () => Promise.resolve('~/Pictures/Umber'),
        chooseFolder: () => Promise.resolve('~/Pictures/Umber'),
        openFolder: () => Promise.resolve(),
        // One of these had a file once, and someone took it out of the folder.
        missing: (ids) => Promise.resolve(ids.filter((id) => id !== 'moved').toSorted()),
        save,
        trash,
        trashAll: () => Promise.resolve(),
        saveAs: () => Promise.resolve(null),
        choosePlace: () => Promise.resolve(null),
        saveCopy: () => Promise.resolve(),
        showCopy: () => Promise.resolve(),
    },
}

const useStores = () => ({
    generation: useGeneration(),
    notifications: useNotifications().notifications,
})

let umber: () => ReturnType<typeof useStores>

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

/** Makes something, which has to work whatever the folder does. */
const make = (prompt: string) =>
    run(async () => {
        expect(await umber().generation.start(request(prompt))).toHaveProperty('outcome')
    })

const start = async () => {
    umber = await openStores(useStores, { host, vault: vaultWith(['openai']) })
}

/** Starts Umber with this in the gallery from before. */
async function startWith(...ids: readonly string[]) {
    closeApp()
    await saveCreations(ids.map((id) => record(id)))
    await start()
}

const copied = () => save.mock.calls.map(([file]) => file.id)

beforeEach(async () => {
    save.mockReset().mockResolvedValue(true)
    trash.mockReset().mockResolvedValue()
    onRunsAtRisk.mockReset()
    engine.run.mockReset().mockResolvedValue([new Blob(['one']), new Blob(['two'])])

    await start()
})

afterEach(closeApp)

test('pictures that never got a file are copied once at the start, past a damaged one', async () => {
    await saveCreations([record('deleted', { deletedAt: Date.now() })])
    save.mockResolvedValueOnce(false)
    await startWith('a damaged one', 'moved', 'older')

    expect(copied()).toEqual(['a damaged one', 'older'])
    expect(umber().notifications).toEqual([])
})

test('a folder that cannot be written is left alone after one try, until the next start', async () => {
    save.mockRejectedValueOnce(new Error('EACCES'))
    await startWith('older', 'oldest')
    expect(copied()).toEqual(['older'])
    expect(umber().notifications).toEqual([])

    await startWith()
    expect(copied()).toEqual(['older', 'older', 'oldest'])
})

test('a picture deleted while it is copied does not stay in the folder', async () => {
    save.mockImplementationOnce(async ({ id }) => {
        await patchCreations([id], { deletedAt: Date.now() })

        return true
    })
    await startWith('older', 'oldest')

    expect(trash.mock.calls).toEqual([[['older']]])
    expect(copied()).toEqual(['older', 'oldest'])
})

test('everything a run made is copied to the folder under its own id', async () => {
    await make('a lighthouse')

    const [job] = umber().generation.jobs
    const ids = job?.status === 'done' ? job.outputs.map((output) => output.id) : []
    expect(copied()).toEqual(ids)
    const [file] = save.mock.calls[0] ?? []
    expect(new TextDecoder().decode(file?.bytes)).toBe('one')
    expect(file?.details).toMatchObject({ prompt: 'a lighthouse', modelId: MODEL.id })
    expect(umber().notifications).toEqual([])
})

test('a folder that cannot be written is reported once and never fails a run', async () => {
    save.mockRejectedValue(new Error('EACCES'))
    await make('a lighthouse')
    await make('a harbour')

    expect(umber().generation.jobs.map(({ status }) => status)).toEqual(['done', 'done'])
    expect(umber().notifications.map(({ title }) => title)).toEqual([
        'Umber could not save to your folder',
    ])

    // It worked in between, so the next failure is news again.
    save.mockResolvedValue(true)
    await make('a jetty')
    save.mockRejectedValue(new Error('EACCES'))
    await make('a pier')
    expect(umber().notifications).toHaveLength(2)
})

test('a run still rendering when everything is erased is never saved', async () => {
    const calls: ((pictures: Blob[]) => void)[] = []
    engine.run.mockImplementation(
        () =>
            new Promise((resolve) => {
                calls.push(resolve)
            }),
    )
    await run(() => void umber().generation.start(request('an erased lighthouse')))
    await run(() => {
        umber().generation.clear()
        calls[0]?.([new Blob(['one'])])
    })

    expect((await allCreations()).map(({ prompt }) => prompt)).not.toContain('an erased lighthouse')
    expect(save).not.toHaveBeenCalled()
})

test('a run is at risk until its provider has it on a ticket', async () => {
    const calls: EngineRequest[] = []
    engine.run.mockImplementation((call) => {
        calls.push(call)
        return new Promise(() => {})
    })
    await run(() => void umber().generation.start(request('a harbour')))
    expect(onRunsAtRisk).toHaveBeenLastCalledWith(1)

    await run(() => calls[0]?.onAccepted?.('ticket'))
    expect(onRunsAtRisk).toHaveBeenLastCalledWith(0)
})
