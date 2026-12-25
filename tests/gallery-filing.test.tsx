import { App } from '@umber/ui'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, test, vi } from 'vitest'

import {
    listCreations,
    patchCreations,
    saveCreations,
    type CreationRecord,
} from '../packages/ui/src/features/gallery/creations-db'

/** Filing a selection from the dock, when the disk takes it and when it does not. */

vi.mock('../packages/ui/src/features/gallery/creations-db', { spy: true })

declare global {
    var IS_REACT_ACT_ENVIRONMENT: boolean
}

function creation(id: string, folder?: string): CreationRecord {
    return {
        id,
        prompt: id,
        modelId: 'nano-banana-3',
        modelName: 'Nano Banana 3',
        providerId: 'google',
        ratio: '1:1',
        createdAt: 1,
        image: new Blob([id], { type: 'image/png' }),
        folder,
    }
}

function find(selector: string): HTMLElement {
    const found = document.querySelector<HTMLElement>(selector)
    if (found === null) throw new Error(`Nothing on screen matches ${selector}`)

    return found
}

async function strike(target: Element, key: string, metaKey = false) {
    await act(async () => {
        target.dispatchEvent(
            new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key, metaKey }),
        )
        await Promise.resolve()
    })
}

/** Puts whatever is selected in the one folder there is. */
async function file() {
    await strike(find('button[aria-label="Folder"]'), 'Enter')
    await act(async () => {
        find('[role="menuitemradio"]').click()
        await Promise.resolve()
    })
}

const selected = () => document.querySelectorAll('[aria-label^="Deselect"]').length

beforeEach(async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    // jsdom does not implement these.
    URL.createObjectURL = () => 'blob:test'
    URL.revokeObjectURL = () => null
    window.scrollTo = () => {}
    Element.prototype.scrollIntoView = () => {}
    await saveCreations([creation('one'), creation('two', 'Launch')])
    location.hash = '#/gallery'

    const container = document.createElement('div')
    document.body.append(container)
    await act(async () => {
        createRoot(container).render(<App />)
        await Promise.resolve()
    })
    await vi.waitFor(() => find('[data-creation-id="one"]'))
})

test('filing that is not stored says so and keeps the selection for another try', async () => {
    await strike(document.body, 'a', true)
    expect(selected()).toBe(2)

    vi.mocked(patchCreations).mockRejectedValueOnce(new Error('disk full'))
    await file()
    expect(document.body.textContent).toContain('Umber could not change your gallery')
    expect(selected()).toBe(2)

    await file()
    expect(selected()).toBe(0)
    expect((await listCreations()).map(({ folder }) => folder)).toEqual(['Launch', 'Launch'])
})
