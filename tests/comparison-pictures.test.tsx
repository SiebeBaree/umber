import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import { TooltipProvider } from '../packages/ui/src/components/ui/tooltip'
import { PickerPanel } from '../packages/ui/src/features/create/picker/picker-panel'
import { useComposer, type Composer } from '../packages/ui/src/features/create/use-composer'
import { KeysProvider } from '../packages/ui/src/features/keys/keys-context'
import { referenceImage } from './model-request'

/** Every model of a comparison gets every attached picture, or takes no part. Kling Image 3.0 takes one. */

declare global {
    var IS_REACT_ACT_ENVIRONMENT: boolean
}

const held: { composer?: Composer } = {}
const nothing = () => {}
let container: HTMLElement
let root: Root

/** Create's composer with its model picker open. */
function Probe() {
    const composer = useComposer()
    held.composer = composer

    return <PickerPanel composer={composer} onDone={nothing} onLocked={nothing} />
}

function now(): Composer {
    if (held.composer === undefined) {
        throw new Error('The composer is not on screen')
    }

    return held.composer
}

const asked = () => now().offers.map(({ offer }) => offer.model.id)
const attach = (count: number) =>
    act(() => now().assets.load(Array.from({ length: count }, () => referenceImage())))

const kling = () => container.querySelector('[role="option"][id$="-kling-image-3"]')
const press = (metaKey = false) =>
    act(() => {
        kling()?.dispatchEvent(new MouseEvent('click', { bubbles: true, metaKey }))
    })

beforeEach(async () => {
    localStorage.clear()
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    // jsdom does not implement these.
    URL.createObjectURL = () => 'blob:test'
    URL.revokeObjectURL = () => null
    container = document.createElement('div')
    document.body.replaceChildren(container)
    root = createRoot(container)
    await act(async () => {
        root.render(
            <KeysProvider>
                <TooltipProvider>
                    <Probe />
                </TooltipProvider>
            </KeysProvider>,
        )
        await Promise.resolve()
    })
})

afterEach(() => {
    act(() => root.unmount())
})

test('a model that cannot take every picture cannot be added, and its row says why', () => {
    attach(2)
    // On its own it can be chosen. That leaves a picture behind, and says so.
    expect(kling()?.ariaDisabled).toBe('false')

    press(true)
    expect(asked()).toEqual(['nano-banana-3'])
    expect(kling()?.ariaDisabled).toBe('true')
    expect(kling()?.textContent).toContain('Kling Image 3.0 takes 1 picture')

    // Not kept for later either.
    attach(1)
    expect(asked()).toEqual(['nano-banana-3'])
    press()
    expect(asked()).toEqual(['nano-banana-3', 'kling-image-3'])
})

test('a model that was added sits out while there are more pictures than it takes', () => {
    press(true)
    attach(1)
    expect(asked()).toEqual(['nano-banana-3', 'kling-image-3'])
    expect(now().assets.notice).toBeNull()

    attach(2)
    expect(asked()).toEqual(['nano-banana-3'])
    expect(now().assets.notice).toBe('Not compared. Kling Image 3.0 takes 1 picture.')

    attach(1)
    expect(asked()).toEqual(['nano-banana-3', 'kling-image-3'])
})

test('sitting out does not hide that a picture was skipped', () => {
    press(true)
    act(() => {
        now().assets.add(
            [referenceImage(), referenceImage(), new File(['x'], 'x.gif', { type: 'image/gif' })],
            'reference',
        )
    })

    expect(now().assets.notice).toBe(
        "Skipped 1 image Nano Banana 3 doesn't take. Not compared. Kling Image 3.0 takes 1 picture.",
    )
})
