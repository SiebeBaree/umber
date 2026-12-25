import { afterEach, beforeEach, expect, test } from 'vitest'

import { closeApp, find, openApp, press, run, strike, type, vaultWith } from './app'
import { referenceImage } from './model-request'

/** Choosing a model in the panel of the bar. */

const RECIPE = '[data-bar] [aria-label^="Model, shape"]'
const chosen = () => find(RECIPE).ariaLabel?.replace(/^.*now /u, '')

/** Opens the panel and searches it. */
async function look(name: string) {
    await run(() => find(RECIPE).click())
    type('[aria-label="Find a model"]', name)
    find('[aria-label="Find a model"]').focus()
}

beforeEach(() => openApp('/', { vault: vaultWith(['google', 'recraft']) }))

afterEach(closeApp)

test('Enter takes the first model that was found', async () => {
    await look('recraft')
    await strike('Enter')
    expect(chosen()).toContain('Recraft')
})

test('Enter takes none that would let go of the pictures', async () => {
    const paste = Object.assign(new Event('paste'), {
        clipboardData: { files: [referenceImage()] },
    })
    await run(() => window.dispatchEvent(paste))
    await look('recraft')
    await strike('Enter')
    expect(chosen()).toBe('Nano Banana 3')
})

test('a model for videos leaves the pictures that are compared alone', async () => {
    await look('nano')
    await press('Compare with Nano Banana Pro')
    await press('Video')
    type('[aria-label="Find a model"]', 'google')
    await strike('Enter')
    await press('Picture')
    expect(chosen()).toBe('Nano Banana 3, Nano Banana Pro')
})
