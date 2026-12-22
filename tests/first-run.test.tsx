import { App } from '@umber/ui'
import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { runGeneration } from '../packages/ui/src/features/generate/engine'
import { localVault } from '../packages/ui/src/features/keys/vault'
// Reached by path rather than through `@umber/ui`: the storage key is an
// internal of the profile feature, and seeding it should not force it into
// the package's public surface.
import { PROFILE_KEY } from '../packages/ui/src/features/profile/profile-context'
import { verifyConnection } from '../packages/ui/src/features/settings/verify-connection'

/**
 * The first minute: the app opens on Create, the first send asks for a key, and
 * the run it was asked for starts by itself once there is one.
 */

vi.mock('../packages/ui/src/features/generate/engine', () => ({
    runGeneration: vi.fn(() => new Promise(() => {})),
}))

vi.mock('../packages/ui/src/features/settings/verify-connection', () => ({
    verifyConnection: vi.fn(() => Promise.resolve({ ok: true })),
}))

/** React only allows `act` where the environment says tests are running. */
declare global {
    var IS_REACT_ACT_ENVIRONMENT: boolean
}

let root: Root | undefined

beforeEach(() => {
    localStorage.clear()
    // jsdom does not implement these.
    URL.createObjectURL = () => 'blob:test'
    URL.revokeObjectURL = () => null
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    vi.clearAllMocks()
})

afterEach(() => {
    act(() => root?.unmount())
    document.body.replaceChildren()
})

function find<T extends Element = HTMLElement>(selector: string): T {
    const found = document.querySelector<T>(selector)

    if (found === null) {
        throw new Error(`Nothing on screen matches ${selector}`)
    }

    return found
}

async function mount() {
    const container = document.createElement('div')
    document.body.append(container)

    await act(async () => {
        root = createRoot(container)
        root.render(
            <StrictMode>
                <App />
            </StrictMode>,
        )
        await Promise.resolve()
    })
    // The router resolves its first match asynchronously, so poll for paint.
    await vi.waitFor(() => find('form[aria-label="Create with AI"]'))
}

/** Typing, as React hears it: through the setter of the element itself. */
function type(field: HTMLInputElement | HTMLTextAreaElement, text: string) {
    act(() => {
        Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')?.set?.call(
            field,
            text,
        )
        field.dispatchEvent(new Event('input', { bubbles: true }))
    })
}

async function submit(form: string) {
    await act(async () => {
        find<HTMLFormElement>(form).requestSubmit()
        await Promise.resolve()
    })
}

async function send(prompt: string) {
    type(find<HTMLTextAreaElement>('textarea'), prompt)
    await submit('form[aria-label="Create with AI"]')
}

async function sendWithoutKey() {
    await mount()
    await send('a lighthouse')
}

/** The offer under the very first picture, while it is there. */
const hint = () =>
    [...document.querySelectorAll('button')].find(({ textContent }) =>
        textContent?.startsWith('Try it on another model'),
    )

test('a stored name is greeted', async () => {
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ name: 'Robin' }))
    await mount()

    expect(document.body.textContent).toContain('Welcome back, Robin')
})

test('the first send asks for a key and starts by itself once there is one', async () => {
    await sendWithoutKey()

    expect(find('[role="dialog"]').textContent).toContain('Connect a key to make this')
    expect(runGeneration).not.toHaveBeenCalled()

    type(find<HTMLInputElement>('[role="dialog"] input'), 'AIza-not-a-real-key')
    await submit('[role="dialog"] form')

    await vi.waitFor(() => {
        expect(runGeneration).toHaveBeenCalledTimes(1)
    })
    expect(vi.mocked(runGeneration).mock.calls[0]?.[0]).toMatchObject({
        prompt: 'a lighthouse',
        providerId: 'google',
    })
    expect(document.querySelector('[role="dialog"][data-state="open"]')).toBeNull()
})

test('a key that is refused says so under the field and starts nothing', async () => {
    vi.mocked(verifyConnection).mockResolvedValueOnce({
        ok: false,
        message: 'Google did not accept this key.',
    })
    await sendWithoutKey()

    type(find<HTMLInputElement>('[role="dialog"] input'), 'AIza-not-a-real-key')
    await submit('[role="dialog"] form')

    expect(find('[role="dialog"]').textContent).toContain('Google did not accept this key.')
    expect(runGeneration).not.toHaveBeenCalled()
})

test('Enter that confirms a word in an input method sends nothing', async () => {
    await mount()
    const prompt = find<HTMLTextAreaElement>('textarea')
    const enter = (isComposing: boolean) =>
        act(() => {
            prompt.dispatchEvent(
                new KeyboardEvent('keydown', { bubbles: true, isComposing, key: 'Enter' }),
            )
        })
    type(prompt, '灯台')

    enter(true)
    expect(document.querySelector('[role="dialog"]')).toBeNull()

    enter(false)
    expect(find('[role="dialog"]').textContent).toContain('Connect a key to make this')
})

test('the first picture is offered to another model with the prompt that made it', async () => {
    vi.mocked(runGeneration)
        .mockResolvedValueOnce([new Blob(['png'], { type: 'image/png' })])
        .mockRejectedValueOnce(new Error('Not today.'))
    await localVault.save({
        providerId: 'openrouter',
        keyTail: '1234',
        credentials: { apiKey: 'test' },
    })
    await mount()

    await send('a lighthouse')
    await vi.waitFor(() => {
        expect(hint()).toBeDefined()
    })

    // Another prompt that comes to nothing leaves the first picture alone again.
    await send('a windmill')
    await vi.waitFor(() => {
        expect(document.body.textContent).toContain('Your image didn’t come out')
        expect(hint()).toBeDefined()
    })

    act(() => hint()?.click())
    await vi.waitFor(() => {
        expect(runGeneration).toHaveBeenCalledTimes(3)
    })
    expect(vi.mocked(runGeneration).mock.calls[2]?.[0]).toMatchObject({ prompt: 'a lighthouse' })
})
