import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { saveCreations } from '../packages/ui/src/features/gallery/creations-db'
import {
    closeApp,
    find,
    notice,
    openApp,
    press,
    record,
    run,
    strike,
    type,
    vaultWith,
    visit,
} from './app'
import { deliver } from './fake-engine'

/** What someone sees of a run, on its own page and on that of another one. */

vi.mock('../packages/ui/src/features/generate/engine', () => import('./fake-engine'))

const at = () => location.hash
/** The model whose picture is on show, of a run with several. */
const shown = () => find('[data-tip][data-keys][aria-pressed=true]').ariaLabel

/** Sends it from New. Returns the page of the run. */
async function send(prompt: string) {
    type('textarea', prompt)
    find('textarea').focus()
    await strike('Enter')

    return at()
}

beforeEach(() => openApp('/', { vault: vaultWith(['google']) }))

afterEach(closeApp)

test('the only picture of a run opens by itself', async () => {
    const page = await send('a fox')
    await run(() => deliver('a fox'))
    expect(at()).toMatch(`${page}/`)
    expect(notice()).toBeUndefined()
})

test('it waits for whoever is typing the next prompt', async () => {
    const page = await send('a fox')
    type('textarea', 'an owl')
    await run(() => deliver('a fox'))
    expect(at()).toBe(page)
})

test('a run from before Umber started goes on with the models it was made with', async () => {
    const old = { runId: 'old', prompt: 'a fox', kind: 'image' } as const
    await saveCreations([
        record('one', { ...old, modelId: 'nano-banana-pro', modelName: 'Nano Banana Pro' }),
        record('two', { ...old, modelId: 'nano-banana-2', modelName: 'Nano Banana 2' }),
    ])
    closeApp()
    await openApp('/run/old', { vault: vaultWith(['google']) })
    expect(find('[data-bar] [aria-label^="Model, shape"]').ariaLabel).toContain(
        'Nano Banana Pro, Nano Banana 2',
    )
})

test('a run that is done while another one is on screen is told', async () => {
    const fox = await send('a fox')
    await press('New')
    const owl = await send('an owl')
    await run(() => deliver('a fox'))
    expect(at()).toBe(owl)
    expect(notice()?.textContent).toContain('Your picture is ready')

    await press('Open', notice())
    expect(at()).toContain(fox)
})

test('models are compared in the same spot, by their digit or the arrows', async () => {
    const both = { runId: 'both', prompt: 'a fox', kind: 'image' } as const
    await saveCreations([
        record('one', { ...both, createdAt: 2, modelName: 'Nano Banana Pro' }),
        record('two', {
            ...both,
            createdAt: 1,
            modelId: 'nano-banana-2',
            modelName: 'Nano Banana 2',
        }),
    ])
    closeApp()
    await openApp('/run/both', { vault: vaultWith(['google']) })

    expect(shown()).toBe('Nano Banana Pro')
    await strike('2')
    expect(shown()).toBe('Nano Banana 2')
    await strike('ArrowRight')
    expect(shown()).toBe('Nano Banana Pro')

    // Whoever comes back from a picture finds that one.
    await visit('/run/both/two')
    await visit('/run/both')
    expect(shown()).toBe('Nano Banana 2')
})

test('the digits work right after sending to several models', async () => {
    await run(() => find('[data-bar] [aria-label^="Model, shape"]').click())
    type('[aria-label="Find a model"]', 'nano')
    await press('Compare with Nano Banana Pro')
    await strike('Escape')
    await send('a fox')
    await strike('2')
    expect(shown()).toBe('Nano Banana Pro')
})
