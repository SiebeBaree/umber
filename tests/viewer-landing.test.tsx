import { App, type KeyVault } from '@umber/ui'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import {
    clearCreations,
    listCreations,
    listTrash,
    saveCreations,
} from '../packages/ui/src/features/gallery/creations-db'

/** A new version that lands in the viewer: it goes there, but not from under a menu that is about the last one. */

declare global {
    var IS_REACT_ACT_ENVIRONMENT: boolean
}

const engine: { land?: (blobs: Blob[]) => void } = {}

vi.mock('../packages/ui/src/features/generate/engine', () => ({
    runGeneration: () =>
        new Promise<Blob[]>((resolve) => {
            engine.land = resolve
        }),
}))

const vault: KeyVault = {
    list: () => Promise.resolve([{ providerId: 'google', keyTail: '1234', addedAt: '' }]),
    save: () => Promise.reject(new Error('the test never connects a key')),
    remove: () => Promise.resolve(),
    credentials: () => Promise.resolve({ apiKey: 'test-key' }),
}

let root: Root | undefined

function find<Found extends HTMLElement>(selector: string): Found {
    const found = document.querySelector<Found>(selector)

    if (found === null) {
        throw new Error(`Nothing on screen matches ${selector}`)
    }

    return found
}

/** A turn of the loop, for everything a key or a click starts here. */
const settled = () =>
    new Promise((resolve) => {
        setTimeout(resolve, 0)
    })

async function strike(target: Element, key: string) {
    await act(async () => {
        target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key }))
        await settled()
    })
}

function type(field: HTMLInputElement | HTMLTextAreaElement, text: string) {
    act(() => {
        Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')?.set?.call(
            field,
            text,
        )
        field.dispatchEvent(new Event('input', { bubbles: true }))
    })
}

async function choose(item: string) {
    const all = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')]
    await act(async () => {
        all.find(({ textContent }) => textContent === item)?.click()
        await settled()
    })
}

/** Asks for a new version of the picture on show, up to where its maker works on it. */
async function edit(prompt: string) {
    await strike(document.activeElement ?? document.body, 'e')
    await vi.waitFor(() => find('[role="dialog"] textarea'))
    type(find<HTMLTextAreaElement>('[role="dialog"] textarea'), prompt)
    await strike(find('[role="dialog"] textarea'), 'Enter')
    await vi.waitFor(() => expect(engine.land).toBeDefined())
}

async function land() {
    await act(async () => {
        engine.land?.([new Blob(['new'], { type: 'image/png' })])
        await settled()
    })
    await vi.waitFor(async () => expect(await listCreations()).toHaveLength(2))
    await act(settled)
}

/** What the viewer shows, by its prompt. */
const shown = () => document.querySelector('[role="dialog"] h2')?.textContent

beforeEach(async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    localStorage.clear()
    delete engine.land
    // jsdom does not implement these.
    URL.createObjectURL = () => 'blob:test'
    URL.revokeObjectURL = () => null
    window.scrollTo = () => {}
    Element.prototype.scrollIntoView = () => {}
    await clearCreations()
    await saveCreations([
        {
            id: 'old',
            prompt: 'a lighthouse',
            modelId: 'nano-banana-3',
            modelName: 'Nano Banana 3',
            providerId: 'google',
            ratio: '1:1',
            createdAt: 1,
            image: new Blob(['old'], { type: 'image/png' }),
        },
    ])
    location.hash = '#/gallery'

    const container = document.createElement('div')
    document.body.replaceChildren(container)
    root = createRoot(container)
    await act(async () => {
        root?.render(<App vault={vault} />)
        await settled()
    })
    await vi.waitFor(() => find('[data-creation-id="old"]'))
    act(() => find('[data-creation-id="old"] button').click())
    await edit('make it red')
})

afterEach(() => {
    act(() => root?.unmount())
})

test('the viewer goes on to a new version when it lands', async () => {
    await land()
    expect(shown()).toBe('make it red')
})

test('an open menu goes on being about the picture it was opened on', async () => {
    await strike(find('button[aria-label="More"]'), 'Enter')
    await land()
    await choose('Delete')

    await vi.waitFor(async () => expect(await listTrash()).toHaveLength(1))
    expect((await listTrash()).map(({ id }) => id)).toEqual(['old'])
})

test('a new folder is for the picture it was asked for', async () => {
    await strike(find('button[aria-label="More"]'), 'Enter')
    await strike(find('[role="menuitem"][aria-haspopup="menu"]'), 'Enter')
    await choose('New folder')
    await land()
    type(find<HTMLInputElement>('[role="dialog"] input'), 'Clients')
    await act(async () => {
        find('[role="dialog"] [type="submit"]').click()
        await settled()
    })

    await vi.waitFor(async () => {
        const filed = (await listCreations()).filter(({ folder }) => folder === 'Clients')
        expect(filed.map(({ id }) => id)).toEqual(['old'])
    })
})
