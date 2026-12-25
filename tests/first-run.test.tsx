import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { runGeneration } from '../packages/ui/src/features/generate/engine'
import { GenerationError } from '../packages/ui/src/features/generate/errors'
import { verifyConnection } from '../packages/ui/src/features/keys/verify-connection'
import { PROFILE_KEY } from '../packages/ui/src/features/profile/use-profile'
import { closeApp, find, openApp, press, run, strike, type, vaultWith } from './app'

/**
 * The first minute: the app opens on New, the first send asks for a key, and the
 * run it was asked for starts by itself once there is one.
 */

vi.mock('../packages/ui/src/features/generate/engine', () => ({
    runGeneration: vi.fn(() => new Promise(() => {})),
}))

vi.mock('../packages/ui/src/features/keys/verify-connection', () => ({
    verifyConnection: vi.fn(() => Promise.resolve({ ok: true })),
}))

const KEY_FIELD = '[aria-label="Paste your Google key"]'

beforeEach(() => {
    vi.clearAllMocks()
})

afterEach(closeApp)

/** Sends the first prompt, and pastes a key into the question that comes of it. */
async function sendAndPaste(key: string) {
    await openApp()
    type('textarea', 'a lighthouse')
    await strike('Enter')
    expect(document.body.textContent).toContain('Umber runs on your own key.')
    expect(runGeneration).not.toHaveBeenCalled()

    await press('Paste a key')
    await press('Google')
    type(KEY_FIELD, key)
    await press('Connect')
}

test('a stored name is greeted', async () => {
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ name: 'Robin' }))
    await openApp()

    expect(document.body.textContent).toContain('What will you create today, Robin?')
})

test('the first send asks for a key and starts by itself once there is one', async () => {
    await sendAndPaste('AIza-not-a-real-key')

    await vi.waitFor(() => {
        expect(runGeneration).toHaveBeenCalledTimes(1)
    })
    expect(vi.mocked(runGeneration).mock.calls[0]?.[0]).toMatchObject({
        prompt: 'a lighthouse',
        providerId: 'google',
    })
    expect(location.hash).toMatch(/^#\/run\//u)
    expect(document.querySelector(KEY_FIELD)).toBeNull()
})

test('the question about a key says what this very run costs', async () => {
    await openApp()
    const price = find('[aria-label^="Make, "]').ariaLabel?.replace('Make, ', '')
    type('textarea', 'a lighthouse')
    await strike('Enter')

    expect(price).toMatch(/^about \$0\.\d\d$/u)
    expect(document.body.textContent).toContain(`You pay the maker directly, ${price} for this.`)
})

test('Enter that is held down orders nothing', async () => {
    await openApp('/', { vault: vaultWith(['google']) })
    type('textarea', 'a lighthouse')
    await strike('Enter', { repeat: true })
    expect(runGeneration).not.toHaveBeenCalled()

    await strike('Enter')
    expect(runGeneration).toHaveBeenCalledTimes(1)
})

test('a run that makes nothing gives the words back for another try', async () => {
    vi.mocked(runGeneration).mockRejectedValueOnce(new GenerationError('Google is busy.'))
    await openApp('/', { vault: vaultWith(['google']) })
    type('textarea', 'a lighthouse')
    await strike('Enter')

    expect(document.body.textContent).toContain('Google is busy.')
    expect(find<HTMLTextAreaElement>('textarea').value).toBe('a lighthouse')
})

test('a key that is refused says so under the field and starts nothing', async () => {
    vi.mocked(verifyConnection).mockResolvedValueOnce({
        ok: false,
        message: 'Google did not accept this key.',
    })
    await sendAndPaste('AIza-not-a-real-key')

    expect(document.body.textContent).toContain('Google did not accept this key.')
    expect(runGeneration).not.toHaveBeenCalled()
})

test('a key that is still checked when the question is closed is not kept', async () => {
    const check = Promise.withResolvers<{ ok: true }>()
    vi.mocked(verifyConnection).mockReturnValueOnce(check.promise)
    await sendAndPaste('AIza-not-a-real-key')
    await strike('Escape')
    expect(document.querySelector(KEY_FIELD)).toBeNull()

    await run(() => check.resolve({ ok: true }))
    expect(localStorage.getItem('umber.vault.v1')).toBeNull()
    expect(runGeneration).not.toHaveBeenCalled()
})

test('Enter that confirms a word in an input method sends nothing', async () => {
    await openApp()
    type('textarea', '灯台')

    await strike('Enter', { isComposing: true })
    expect(document.body.textContent).not.toContain('Umber runs on your own key.')

    await strike('Enter')
    expect(document.body.textContent).toContain('Umber runs on your own key.')
})
