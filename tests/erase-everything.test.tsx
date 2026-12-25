import type { Host } from '@umber/ui'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { allCreations, saveCreations } from '../packages/ui/src/features/gallery/creations-db'
import type { McpBridge, McpStatus } from '../packages/ui/src/features/mcp/contract'
import { PROFILE_KEY } from '../packages/ui/src/features/profile/use-profile'
import {
    closeApp,
    find,
    notice,
    openApp,
    press,
    record,
    strike,
    type,
    vaultWith,
    visit,
} from './app'

/** Erasing everything: what is on screen goes along, and copies on a drive without a trash are not forgotten. */

const drive = { files: new Set<string>(), hasTrash: false }
const keys = new Set<string>()

/** Skips what it does not have and refuses the rest, like the shell. */
function trash(ids: readonly string[]): Promise<void> {
    const found = ids.filter((id) => drive.files.has(id))
    if (found.length > 0 && !drive.hasTrash) return Promise.reject(new Error('no trash here'))
    for (const id of found) drive.files.delete(id)

    return Promise.resolve()
}

const host: Host = {
    library: {
        folder: () => Promise.resolve('/Volumes/Photos'),
        chooseFolder: () => Promise.resolve('/Volumes/Photos'),
        openFolder: () => Promise.resolve(),
        missing: () => Promise.resolve([]),
        save: () => Promise.resolve(true),
        trash,
        trashAll: () => trash([...drive.files]),
        saveAs: () => Promise.resolve(null),
        choosePlace: () => Promise.resolve(null),
        saveCopy: () => Promise.resolve(),
        showCopy: () => Promise.resolve(),
    },
}

const vault = vaultWith([], {
    list: () => Promise.resolve([...keys].map((providerId) => ({ providerId, addedAt: '' }))),
    remove: (providerId) => {
        keys.delete(providerId)

        return Promise.resolve()
    },
})

const status: McpStatus = {
    enabled: true,
    access: 'both',
    limits: [],
    question: null,
    listening: true,
    url: '',
    error: null,
}

/** The shell while an agent still has something being made. */
const busy: McpBridge = {
    status: () => Promise.resolve(status),
    update: () => Promise.resolve(status),
    reset: () => Promise.resolve(false),
    onStatus: () => () => {},
    answer: () => Promise.resolve(),
    apps: () => Promise.resolve([]),
    connect: () => Promise.resolve([]),
    disconnect: () => Promise.resolve([]),
    handle: () => () => {},
}

/** Asks for it, and says yes once there was time to read what goes. */
async function erase() {
    await press('Erase')
    const asked = Date.now()
    vi.spyOn(Date, 'now').mockReturnValue(asked + 1000)
    await press('Erase')
}

beforeEach(async () => {
    drive.files = new Set(['fox', 'deleted from the gallery long ago'])
    drive.hasTrash = false
    keys.add('openai')
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ name: 'Ada' }))
    await saveCreations([record('fox')])
    await openApp('/settings/general', { host, vault })
})

afterEach(() => {
    closeApp()
    vi.restoreAllMocks()
})

test('a second click on the same spot erases nothing, and neither does coming back later', async () => {
    await press('Erase')
    expect(document.body.textContent).toContain(
        'Erase 1 picture, your folders and keys for good?Copies on disk go to the trash.',
    )
    await press('Erase')
    expect(await allCreations()).toHaveLength(1)

    await visit('/')
    await visit('/settings/general')
    expect(document.body.textContent).not.toContain('for good?')
})

test('copies that would not go hold nothing else up and are tried again', async () => {
    await erase()
    expect(await allCreations()).toEqual([])
    expect(keys.size).toBe(0)
    expect(localStorage.getItem(PROFILE_KEY)).toBeNull()
    expect(find<HTMLInputElement>('[aria-label="Your name"]').value).toBe('')
    expect(document.body.textContent).toContain('Copies are still in your folder')
    expect(location.hash).toBe('#/settings/general')

    drive.hasTrash = true
    await erase()
    expect(drive.files.size).toBe(0)
    expect(location.hash).toBe('#/')
})

/** The photos that the templates of earlier versions kept, still open. */
function oldTemplates(): Promise<IDBDatabase> {
    return new Promise((resolve) => {
        const request = indexedDB.open('umber-templates')

        request.addEventListener('upgradeneeded', () => {
            request.result.createObjectStore('photos').put(new Blob(['me']), 'me')
        })
        request.addEventListener('success', () => resolve(request.result))
    })
}

test('what the old templates kept goes too, and it is told when it would not', async () => {
    drive.hasTrash = true
    localStorage.setItem('umber.templates.v1', '{}')
    const templates = await oldTemplates()
    await erase()
    expect(document.body.textContent).toContain('Some of it could not be erased')
    expect(location.hash).toBe('#/settings/general')

    templates.close()
    await erase()
    expect(localStorage.getItem('umber.templates.v1')).toBeNull()
    expect((await indexedDB.databases()).map(({ name }) => name)).not.toContain('umber-templates')
    expect(location.hash).toBe('#/')
})

test('nothing is erased while an agent is busy, and that is what it says', async () => {
    closeApp()
    await openApp('/settings/general', { host, vault, mcp: busy })
    await erase()

    expect(document.body.textContent).toContain('Nothing is erased yet')
    expect(document.body.textContent).toContain('An agent is still making something.')
    expect(await allCreations()).toHaveLength(1)
    expect(keys.size).toBe(1)
})

test('a key that would not go is not told as copies that would not', async () => {
    drive.hasTrash = true
    vi.spyOn(vault, 'remove').mockRejectedValueOnce(new Error('in use'))
    await erase()

    expect(document.body.textContent).toContain('Some of it could not be erased')
    expect(document.body.textContent).not.toContain('Copies are still in your folder')
})

test('the gallery starts over, without the last search or an Undo that does nothing', async () => {
    drive.hasTrash = true
    await visit('/gallery')
    await strike('a', { metaKey: true })
    await strike('Backspace')
    type('[aria-label="Find a picture"]', 'fox')
    expect(notice()?.textContent).toContain('Undo')

    // Where there is no bar, it comes up to tell it.
    await visit('/settings/general')
    expect(notice()?.textContent).toContain('Undo')
    await erase()
    expect(notice()).toBeUndefined()

    await visit('/gallery')
    expect(document.body.textContent).toContain('Everything you make lands here.')
    await strike('z', { metaKey: true })
    expect(document.body.textContent).not.toContain('could not')
})
