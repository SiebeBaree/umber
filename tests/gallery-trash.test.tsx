import { act, useMemo } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import {
    clearCreations,
    deleteCreations,
    listCreations,
    listTrash,
    patchCreations,
    saveCreations,
    type CreationRecord,
} from '../packages/ui/src/features/gallery/creations-db'
import {
    GalleryProvider,
    useGallery,
    type GalleryApi,
} from '../packages/ui/src/features/gallery/gallery-context'
import { HostProvider } from '../packages/ui/src/features/host/host-context'
import type { LibraryBridge } from '../packages/ui/src/features/library/contract'
import { NotificationStack } from '../packages/ui/src/features/notifications/notification-stack'
import {
    NotificationsProvider,
    useNotifications,
} from '../packages/ui/src/features/notifications/notifications-context'

/**
 * Deleting without a question: it happens at once, everything can be taken back,
 * and the folder on disk follows along in the right order.
 */

vi.mock('../packages/ui/src/features/gallery/creations-db', { spy: true })

declare global {
    var IS_REACT_ACT_ENVIRONMENT: boolean
}

/** What the folder was asked to do, in order. */
let disk: string[] = []
let root: Root | null = null
const store: { api: GalleryApi | null; notices: readonly string[] } = { api: null, notices: [] }

const LIBRARY: LibraryBridge = {
    folder: () => Promise.resolve('/Pictures/Umber'),
    chooseFolder: () => Promise.resolve('/Pictures/Umber'),
    openFolder: () => Promise.resolve(),
    trashAll: () => Promise.resolve(),
    reveal: () => Promise.resolve(true),
    save: ({ id }) => {
        disk.push(`save ${id}`)

        return Promise.resolve()
    },
    // Slow enough for an undo to arrive while the files are still moving.
    trash: async (ids) => {
        await new Promise((resolve) => {
            setTimeout(resolve, 20)
        })
        disk.push(`trash ${ids.join(' ')}`)
    },
}

function Probe() {
    store.api = useGallery()
    store.notices = useNotifications().notifications.map(({ title }) => title)

    return null
}

function App() {
    const host = useMemo(() => ({ library: LIBRARY }), [])

    return (
        <HostProvider value={host}>
            <NotificationsProvider>
                <GalleryProvider>
                    <Probe />
                    <NotificationStack />
                </GalleryProvider>
            </NotificationsProvider>
        </HostProvider>
    )
}

function creation(id: string): CreationRecord {
    return {
        id,
        prompt: id,
        modelId: 'nano-banana-3',
        modelName: 'Nano Banana 3',
        providerId: 'google',
        ratio: '1:1',
        createdAt: Date.now(),
        image: new Blob([id], { type: 'image/png' }),
    }
}

function gallery(): GalleryApi {
    if (store.api === null) {
        throw new Error('the probe never mounted')
    }

    return store.api
}

async function run(change: () => void) {
    await act(async () => {
        change()
        await Promise.resolve()
    })
}

const kept = () => gallery().creations?.kept.map(({ id }) => id)
const deleted = () => gallery().creations?.deleted.map(({ id }) => id)

beforeEach(async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    // jsdom does not implement object URLs.
    URL.createObjectURL = () => 'blob:test'
    URL.revokeObjectURL = () => null
    disk = []
    await clearCreations()
    await saveCreations([creation('one'), creation('two'), creation('three')])
    const container = document.createElement('div')
    document.body.replaceChildren(container)
    root = createRoot(container)
    await run(() => root?.render(<App />))
    await vi.waitFor(() => {
        expect(kept()).toHaveLength(3)
    })
})

afterEach(() => {
    act(() => root?.unmount())
})

test('undo from the notice puts everything back, after the files are gone from the folder', async () => {
    await run(() => {
        gallery().remove(['one', 'two'])
    })
    expect(kept()).toEqual(['three'])
    expect(deleted()?.toSorted()).toEqual(['one', 'two'])
    expect(document.querySelector('li')?.textContent).toBe('2 deletedUndo')

    await run(() => {
        document.querySelector<HTMLButtonElement>('li button')?.click()
    })
    await vi.waitFor(() => {
        expect(disk).toEqual(['trash one two', 'save one', 'save two'])
    })
    expect(kept()?.toSorted()).toEqual(['one', 'three', 'two'])
    expect(await listTrash()).toEqual([])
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
    expect(await listCreations()).toHaveLength(3)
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
    expect([...(gallery().creations?.gone ?? [])]).toEqual(['one'])
})

test('a deletion that is not stored takes its notice back, and undo skips it', async () => {
    await run(() => {
        gallery().remove(['one'])
    })
    vi.mocked(patchCreations).mockRejectedValueOnce(new Error('disk full'))
    await run(() => {
        gallery().remove(['two'])
    })
    expect(kept()?.toSorted()).toEqual(['three', 'two'])
    expect(store.notices).toEqual(['Umber could not change your gallery'])
    expect(disk).not.toContain('trash two')

    await run(() => {
        gallery().undo()
    })
    await vi.waitFor(() => {
        expect(deleted()).toEqual([])
    })
})
