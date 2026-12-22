import { App } from '@umber/ui'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import {
    clearCreations,
    listCreations,
    listTrash,
    saveCreations,
    type CreationRecord,
} from '../packages/ui/src/features/gallery/creations-db'

/**
 * The viewer lies over the page it was opened from, and both listen on the
 * window. One key press must never reach the two of them.
 */

declare global {
    var IS_REACT_ACT_ENVIRONMENT: boolean
}

let root: Root | undefined

function creation(id: string, createdAt: number): CreationRecord {
    return {
        id,
        prompt: id,
        modelId: 'nano-banana-3',
        modelName: 'Nano Banana 3',
        providerId: 'google',
        ratio: '1:1',
        createdAt,
        image: new Blob([id], { type: 'image/png' }),
    }
}

function find(selector: string): HTMLElement {
    const found = document.querySelector<HTMLElement>(selector)

    if (found === null) {
        throw new Error(`Nothing on screen matches ${selector}`)
    }

    return found
}

function strike(key: string, meta = false) {
    const target = document.activeElement ?? document.body
    target.dispatchEvent(
        new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key, metaKey: meta }),
    )
}

async function press(key: string, meta = false) {
    await act(async () => {
        strike(key, meta)
        await Promise.resolve()
    })
}

/** The picture the viewer shows, by its prompt. Nothing while it is closed. */
const shown = () => document.querySelector('[role="dialog"][data-state="open"] h2')?.textContent
const selected = () => document.querySelectorAll('[aria-label^="Deselect"]').length

beforeEach(async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    localStorage.clear()
    // jsdom does not implement these.
    URL.createObjectURL = () => 'blob:test'
    URL.revokeObjectURL = () => null
    window.scrollTo = () => {}
    Element.prototype.scrollIntoView = () => {}
    await clearCreations()
    await saveCreations([creation('old', 1), creation('middle', 2), creation('new', 3)])
    location.hash = '#/gallery'

    const container = document.createElement('div')
    document.body.replaceChildren(container)
    root = createRoot(container)
    await act(async () => {
        root?.render(<App />)
        await Promise.resolve()
    })
    await vi.waitFor(() => find('[data-creation-id="new"]'))
})

afterEach(() => {
    act(() => root?.unmount())
})

test('the page behind the viewer gets no keys', async () => {
    act(() => find('[data-creation-id="new"] button').click())
    expect(shown()).toBe('new')

    await press('a', true)
    expect(selected()).toBe(0)

    await press('ArrowRight')
    expect(shown()).toBe('middle')

    // Only the one on show is deleted, once, and the viewer moves on.
    await press('Backspace', true)
    await vi.waitFor(() => {
        expect(shown()).toBe('old')
    })
    expect((await listTrash()).map(({ id }) => id)).toEqual(['middle'])
    expect(await listCreations()).toHaveLength(2)

    // The same key is the page's own again once the viewer is gone.
    await press('Escape')
    expect(shown()).toBeUndefined()
    await press('a', true)
    expect(selected()).toBe(2)
})

test('deleting faster than the gallery answers never ends on a deleted picture', async () => {
    act(() => find('[data-creation-id="old"] button').click())

    // Twice on the last one of the wall, with nothing awaited in between.
    act(() => strike('Backspace', true))
    act(() => strike('Backspace', true))
    await vi.waitFor(() => {
        expect(shown()).toBe('middle')
    })
    expect((await listTrash()).map(({ id }) => id)).toEqual(['old'])

    await press('Backspace', true)
    await vi.waitFor(() => {
        expect(shown()).toBe('new')
    })
    await press('Backspace', true)
    await vi.waitFor(() => {
        expect(shown()).toBeUndefined()
    })
})

test('Escape closes the details before the viewer, also from under a tooltip', async () => {
    act(() => find('[data-creation-id="new"] button').click())
    act(() => find('[aria-label="Details"]').click())
    // Having the focus brings the tooltip up, and that one hears Escape first.
    act(() => find('[aria-label="Copy prompt"]').focus())
    expect(find('[role="tooltip"]').textContent).toBe('Copy prompt')

    await press('Escape')
    expect(find('button[aria-label="Details"]').ariaExpanded).toBe('false')
    expect(shown()).toBe('new')

    await press('Escape')
    expect(shown()).toBeUndefined()
})
