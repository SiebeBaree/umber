import { App, type KeyVault } from '@umber/ui'
import { act, StrictMode, useEffect, type ComponentProps, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { AppProviders } from '../packages/ui/src/app-providers'
import type { CreationRecord } from '../packages/ui/src/features/gallery/records'

/** The whole app on a page in jsdom, and what someone does with it. */

declare global {
    var IS_REACT_ACT_ENVIRONMENT: boolean
}

/** What jsdom does not have. It has no layout either, and a wall without room shows nothing. */
function fillIn() {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
    }
    URL.createObjectURL = () => 'blob:umber'
    URL.revokeObjectURL = () => {}
    window.scrollTo = () => {}
    Element.prototype.checkVisibility = () => true
    Element.prototype.scrollIntoView = () => {}
    Object.defineProperties(HTMLElement.prototype, {
        clientWidth: { configurable: true, value: 1200 },
        clientHeight: { configurable: true, value: 800 },
    })
}

let root: Root | undefined

/** Three are enough for everything that a mount or a press starts today. The database takes some for every answer. */
const TURNS = 10

/** One turn of the loop. */
const turn = () =>
    new Promise<void>((resolve) => {
        setTimeout(resolve, 0)
    })

/** Does something to the page or a store, and lets what comes of it have its turns. */
export async function run(change: () => unknown) {
    await act(async () => {
        await change()
    })

    for (let taken = 0; taken < TURNS; taken += 1) {
        // Each in its own `act`: React draws at the end of one, and drawing starts new work.
        // oxlint-disable-next-line no-await-in-loop
        await act(turn)
    }
}

function open(screen: ReactNode) {
    fillIn()
    const container = document.createElement('div')
    document.body.replaceChildren(container)

    return run(() => {
        root = createRoot(container)
        root.render(<StrictMode>{screen}</StrictMode>)
    })
}

/** Starts Umber on an address, like `/gallery`. */
export function openApp(address = '/', shell: ComponentProps<typeof App> = {}) {
    location.hash = `#${address}`

    return open(<App {...shell} />)
}

/** Starts Umber without a screen. Returns what the hook says of its stores right now. */
export async function openStores<Stores>(
    useStores: () => Stores,
    shell: Omit<ComponentProps<typeof AppProviders>, 'children'> = {},
): Promise<() => Stores> {
    const now: { stores?: Stores } = {}

    function Probe() {
        const stores = useStores()

        useEffect(() => {
            now.stores = stores
        })

        return null
    }

    await open(
        <AppProviders {...shell}>
            <Probe />
        </AppProviders>,
    )

    return () => {
        if (now.stores === undefined) {
            throw new Error('Umber did not start')
        }

        return now.stores
    }
}

/** A vault with a key of each of these. */
export function vaultWith(providerIds: readonly string[], rest: Partial<KeyVault> = {}): KeyVault {
    return {
        list: () => Promise.resolve(providerIds.map((providerId) => ({ providerId, addedAt: '' }))),
        save: ({ providerId }) => Promise.resolve({ providerId, addedAt: '' }),
        remove: () => Promise.resolve(),
        credentials: () => Promise.resolve({ apiKey: 'test-key' }),
        ...rest,
    }
}

/** Closes whatever was started, and forgets what it remembered. */
export function closeApp() {
    act(() => root?.unmount())
    localStorage.clear()
}

export function visit(address: string) {
    return run(() => {
        location.hash = `#${address}`
    })
}

export function find<Found extends Element = HTMLElement>(selector: string): Found {
    const found = document.querySelector<Found>(selector)

    if (found === null) {
        throw new Error(`Nothing on screen matches ${selector}`)
    }

    return found
}

/** What the bar tells right now. A tab that went back into it still has its last words. */
export function notice(): Element | undefined {
    return [...document.querySelectorAll('[data-notice]')].find(
        (told) => told.closest('[inert]') === null,
    )
}

/** Presses the button that says this first, or is called this. */
export async function press(label: string, within: ParentNode = document) {
    const button = [...within.querySelectorAll('button')].find(
        ({ ariaLabel, textContent }) =>
            textContent?.trim().startsWith(label) || ariaLabel === label,
    )

    if (button === undefined) {
        throw new Error(`No button says ${label}`)
    }

    await run(() => button.click())
}

/** Typing, as React hears it: through the setter of the element itself. */
export function type(selector: string, text: string) {
    const field = find(selector)

    act(() => {
        Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')?.set?.call(
            field,
            text,
        )
        field.dispatchEvent(new Event('input', { bubbles: true }))
    })
}

/** What Enter does in the field of a form, which jsdom leaves to the test. */
export function submit(form: string) {
    return run(() => find<HTMLFormElement>(form).requestSubmit())
}

/** A key, for whatever has the focus. */
export function strike(key: string, rest: KeyboardEventInit = {}) {
    return run(() => {
        const target = document.activeElement ?? document.body
        target.dispatchEvent(
            new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key, ...rest }),
        )
    })
}

/** A creation the way it is stored. */
export function record(id: string, rest: Partial<CreationRecord> = {}): CreationRecord {
    return {
        id,
        prompt: id,
        modelId: 'nano-banana-3',
        modelName: 'Nano Banana 3',
        providerId: 'google',
        ratio: '1:1',
        createdAt: 1,
        image: new Blob([id], { type: 'image/png' }),
        ...rest,
    }
}
