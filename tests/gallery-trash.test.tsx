import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import {
    allCreations,
    deleteCreations,
    patchCreations,
    saveCreations,
} from '../packages/ui/src/features/gallery/creations-db'
import { useGallery } from '../packages/ui/src/features/gallery/gallery-context'
import type { LibraryBridge } from '../packages/ui/src/features/library/contract'
import { useNotifications } from '../packages/ui/src/features/notifications/notifications-context'
import { closeApp, openStores, record, run } from './app'

/**
 * Deleting without a question: it happens at once, everything can be taken back,
 * and the folder on disk follows along in the right order.
 */

vi.mock('../packages/ui/src/features/gallery/creations-db', { spy: true })

/** What the folder was asked to do, in order. */
let disk: string[] = []
/** Whether it lets go of a file. */
let isStuck = false

const LIBRARY: LibraryBridge = {
    folder: () => Promise.resolve('/Pictures/Umber'),
    chooseFolder: () => Promise.resolve('/Pictures/Umber'),
    openFolder: () => Promise.resolve(),
    trashAll: () => Promise.resolve(),
    saveAs: () => Promise.resolve(null),
    choosePlace: () => Promise.resolve(null),
    saveCopy: () => Promise.resolve(),
    showCopy: () => Promise.resolve(),
    missing: () => Promise.resolve([]),
    save: ({ id }) => {
        disk.push(`save ${id}`)

        return Promise.resolve(true)
    },
    // Slow enough for an undo to arrive while the files are still moving.
    trash: async (ids) => {
        await new Promise((resolve) => {
            setTimeout(resolve, 20)
        })
        disk.push(`trash ${ids.join(' ')}`)

        if (isStuck) {
            throw new Error('in use')
        }
    },
}

const useStores = () => ({
    gallery: useGallery(),
    notices: useNotifications().notifications,
})

let umber: () => ReturnType<typeof useStores>

const gallery = () => umber().gallery
const kept = () => gallery().kept.map(({ id }) => id)
const deleted = () => gallery().deleted.map(({ id }) => id)

beforeEach(async () => {
    disk = []
    isStuck = false
    await saveCreations([record('one'), record('two'), record('three')])
    umber = await openStores(useStores, { host: { library: LIBRARY } })
    await vi.waitFor(() => {
        expect(kept()).toHaveLength(3)
    })
})

afterEach(closeApp)

test('undo from the notice puts everything back, after the files are gone from the folder', async () => {
    await run(() => {
        gallery().remove(['one', 'two'])
    })
    expect(kept()).toEqual(['three'])
    expect(deleted().toSorted()).toEqual(['one', 'two'])
    expect(umber().notices.map(({ title }) => title)).toEqual(['2 pictures deleted'])

    await run(() => {
        umber().notices[0]?.action?.run()
    })
    await vi.waitFor(() => {
        expect(disk).toEqual(['trash one two', 'save one', 'save two'])
    })
    expect(kept().toSorted()).toEqual(['one', 'three', 'two'])
    expect(umber().notices).toEqual([])
})

test('undo goes back one deletion at a time', async () => {
    await run(() => {
        gallery().remove(['one'])
    })
    await run(() => {
        gallery().remove(['two'])
    })
    await run(() => {
        gallery().undo()
    })
    await vi.waitFor(() => {
        expect(deleted()).toEqual(['one'])
    })
    await run(() => {
        gallery().undo()
    })
    await vi.waitFor(() => {
        expect(deleted()).toEqual([])
    })
    expect(await allCreations()).toHaveLength(3)
})

test('what was erased is still known to be gone, and what was put back is not', async () => {
    await run(() => {
        gallery().remove(['one', 'two'])
    })
    await run(() => {
        gallery().putBack(['two'])
        void deleteCreations(['one'])
    })
    await vi.waitFor(() => {
        expect(deleted()).toEqual([])
    })
    expect([...gallery().gone]).toEqual(['one'])
})

test('a deletion that is not stored takes its notice back, and undo skips it', async () => {
    await run(() => {
        gallery().remove(['one'])
    })
    vi.mocked(patchCreations).mockRejectedValueOnce(new Error('disk full'))
    await run(() => {
        gallery().remove(['two'])
    })
    expect(kept().toSorted()).toEqual(['three', 'two'])
    expect(umber().notices.map(({ title }) => title)).toEqual([
        'Umber could not change your gallery',
    ])
    expect(disk).not.toContain('trash two')

    await run(() => {
        gallery().undo()
    })
    await vi.waitFor(() => {
        expect(deleted()).toEqual([])
    })
})

test('undo skips what was deleted for good in the meantime', async () => {
    await run(() => gallery().remove(['one', 'two']))
    await run(() => gallery().deleteForGood(['one']))
    await run(() => gallery().undo())

    await vi.waitFor(() => {
        expect(kept().toSorted()).toEqual(['three', 'two'])
    })
    expect(deleted()).toEqual([])
})

test('deleting for good asks the folder again, and says it when a file stays', async () => {
    isStuck = true
    await run(() => gallery().remove(['one']))
    await run(() => gallery().deleteForGood(['one']))
    await vi.waitFor(() => {
        expect(umber().notices.map(({ title }) => title)).toEqual([
            'Copies are still in your folder',
        ])
    })
    expect(disk).toEqual(['trash one', 'trash one'])
    expect(await allCreations()).toHaveLength(2)
})

test('what was deleted long ago is gone at the next start, and its file as well', async () => {
    closeApp()
    await saveCreations([
        record('one', { deletedAt: Date.now() - 31 * 86_400_000 }),
        record('two', { deletedAt: Date.now() }),
    ])
    umber = await openStores(useStores, { host: { library: LIBRARY } })

    await vi.waitFor(() => {
        // Strict mode starts everything twice.
        expect(new Set(disk)).toEqual(new Set(['trash one']))
    })
    expect([kept(), deleted()]).toEqual([['three'], ['two']])
})
