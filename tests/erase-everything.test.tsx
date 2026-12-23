import { App, type Host, type KeyVault } from '@umber/ui'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { listCreations, saveCreations } from '../packages/ui/src/features/gallery/creations-db'
import { PROFILE_KEY } from '../packages/ui/src/features/profile/profile-context'

/** Erasing everything: what is on screen goes along, and copies on a drive without a trash are not forgotten. */

declare global {
    var IS_REACT_ACT_ENVIRONMENT: boolean
}

const drive = { files: new Set<string>(), hasTrash: false }
const keys = new Set<string>()
let root: Root | undefined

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
        save: () => Promise.resolve(),
        trash,
        trashAll: () => trash([...drive.files]),
        reveal: () => Promise.resolve(true),
    },
}

const vault: KeyVault = {
    list: () =>
        Promise.resolve([...keys].map((providerId) => ({ providerId, keyTail: '', addedAt: '' }))),
    save: () => Promise.reject(new Error('the test never connects a key')),
    remove: (providerId) => {
        keys.delete(providerId)

        return Promise.resolve()
    },
    credentials: () => Promise.resolve(null),
}

/** A turn of the loop, for everything a click or a mount starts here. */
const settled = () =>
    new Promise((resolve) => {
        setTimeout(resolve, 0)
    })

const dialog = () => document.querySelector('[role="dialog"][data-state="open"]')

function button(label: string): HTMLButtonElement {
    const all = [...document.querySelectorAll('button')]
    const found = all.find(({ textContent }) => textContent === label)
    if (found === undefined) throw new Error(`Nothing on screen says ${label}`)

    return found
}

async function press(label: string) {
    await act(async () => {
        button(label).click()
        await settled()
    })
}

function type(field: HTMLInputElement | null | undefined, text: string) {
    act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, text)
        field?.dispatchEvent(new Event('input', { bubbles: true }))
    })
}

async function strike(key: string, metaKey = false) {
    await act(async () => {
        document.body.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key, metaKey }))
        await settled()
    })
}

async function visit(hash: string) {
    await act(async () => {
        window.location.hash = hash
        await settled()
    })
}

beforeEach(async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    URL.createObjectURL = () => 'blob:umber'
    URL.revokeObjectURL = () => null
    Element.prototype.scrollIntoView = () => {}
    drive.files = new Set(['fox', 'deleted from the gallery long ago'])
    drive.hasTrash = false
    keys.add('openai')
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ name: 'Ada' }))
    await saveCreations([
        {
            id: 'fox',
            prompt: 'a white fox',
            modelId: 'nano-banana-3',
            modelName: 'Nano Banana 3',
            providerId: 'google',
            ratio: '1:1',
            createdAt: Date.now(),
            image: new Blob(['fox'], { type: 'image/png' }),
        },
    ])

    window.location.hash = '#/settings'
    const container = document.createElement('div')
    document.body.append(container)
    await act(async () => {
        root = createRoot(container)
        root.render(<App host={host} vault={vault} />)
        await settled()
    })
    await vi.waitFor(() => button('Erase'))
})

afterEach(() => {
    act(() => root?.unmount())
    document.body.replaceChildren()
})

test('copies that would not go hold nothing else up and are tried again', async () => {
    await press('Erase')
    type(dialog()?.querySelector('input'), 'ERASE')

    await press('Erase everything')
    expect(await listCreations()).toEqual([])
    expect(keys.size).toBe(0)
    expect(localStorage.getItem(PROFILE_KEY)).toBeNull()
    expect(dialog()?.textContent).toContain('copies in your folder could not go to the trash')

    // The copies are still there, so a second try must not say it worked.
    await press('Erase everything')
    expect(dialog()?.textContent).toContain('copies in your folder could not go to the trash')

    drive.hasTrash = true
    await press('Erase everything')
    expect(drive.files.size).toBe(0)
    expect(dialog()).toBeNull()
    expect(window.location.hash).toBe('#/')
})

test('a key that would not go is not told as copies that would not', async () => {
    const remove = vi.spyOn(vault, 'remove').mockRejectedValueOnce(new Error('in use'))
    await press('Erase')
    type(dialog()?.querySelector('input'), 'ERASE')
    await press('Erase everything')

    expect(remove).toHaveBeenCalledOnce()
    expect(dialog()?.textContent).toContain('Some of it could not be erased. Try again.')
})

test('the gallery starts over, without the last search or an Undo that does nothing', async () => {
    drive.hasTrash = true
    await visit('#/gallery')
    await vi.waitFor(() => expect(document.querySelector('[data-creation-id="fox"]')).toBeTruthy())
    await strike('a', true)
    await strike('Backspace', true)
    await strike('/')
    type(document.querySelector<HTMLInputElement>('[aria-label="Search the gallery"]'), 'fox')
    expect(document.body.textContent).toContain('Undo')

    await visit('#/settings')
    await press('Erase')
    type(dialog()?.querySelector('input'), 'ERASE')
    await press('Erase everything')
    await vi.waitFor(() => expect(document.body.textContent).not.toContain('Undo'))

    await visit('#/gallery')
    expect(document.querySelector('h2')?.textContent).toBe('Nothing here yet')
})
