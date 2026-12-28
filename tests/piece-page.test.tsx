import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { allCreations, saveCreations } from '../packages/ui/src/features/gallery/creations-db'
import { closeApp, find, notice, openApp, press, record, run, strike, type, vaultWith } from './app'
import { deliver } from './fake-engine'

/** An open picture: how to get to it, past it and back, and what happens to it while it is open. */

vi.mock('../packages/ui/src/features/generate/engine', () => import('./fake-engine'))

const at = () => location.hash

/** Whether a version lies in the open picture, which has more than one of them for a while. */
const isLayer = (prompt: string) =>
    find('[aria-label="Fill the window"]').parentElement?.querySelector(`[alt="${prompt}"]`) !==
    null

/** What stands over the open picture about the changes that are being made. */
const changing = () =>
    [...document.querySelectorAll('[data-picture] li')].map((line) => line.textContent)

const liftM = () =>
    run(() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'm', bubbles: true })))

async function change(words: string) {
    type('textarea', words)
    find('textarea').focus()
    await strike('Enter')
}

beforeEach(async () => {
    await saveCreations([
        record('fox', { createdAt: 3 }),
        record('owl', { createdAt: 2, folder: 'Launch' }),
        record('elk', { createdAt: 1, folder: 'Launch' }),
    ])
    await openApp('/gallery', { vault: vaultWith(['google']) })
})

afterEach(closeApp)

test('a click opens it, the arrows go along the wall and Escape goes back', async () => {
    await press('Open "fox"')
    expect(at()).toBe('#/gallery/fox')

    await strike('ArrowRight')
    await strike('ArrowRight')
    expect(at()).toBe('#/gallery/elk')
    // This is the last one, so there is nowhere to go.
    await strike('ArrowRight')
    expect(at()).toBe('#/gallery/elk')

    await strike('Escape')
    await vi.waitFor(() => expect(at()).toBe('#/gallery'))
})

test('deleting goes on to the next one, and an undo comes back to it', async () => {
    await press('Open "owl"')
    await strike('Backspace')
    expect(at()).toBe('#/gallery/elk')

    await strike('z', { metaKey: true })
    expect(at()).toBe('#/gallery/owl')
})

test('a change shows by itself, in the folder of its picture and still between its neighbours', async () => {
    await press('Launch')
    await press('Open "owl"')
    await change('in the snow')
    await run(() => deliver('in the snow'))

    const landed = (await allCreations()).find(({ prompt }) => prompt === 'in the snow')
    expect(landed).toMatchObject({ parentId: 'owl', version: 2, folder: 'Launch' })
    expect(at()).toBe(`#/gallery/${landed?.id}`)

    await strike('ArrowUp')
    expect(at()).toBe('#/gallery/owl')
})

test('a version someone points at does not stay over the next picture', async () => {
    await press('Open "owl"')
    await change('in the snow')
    await run(() => deliver('in the snow'))
    const older = find('[aria-label="Versions"] button:not([aria-current])')
    await run(() => older.dispatchEvent(new MouseEvent('pointermove', { bubbles: true })))
    expect(isLayer('owl')).toBe(true)

    await strike('ArrowRight')
    expect(isLayer('owl')).toBe(false)
})

test('a change waits for whoever is typing the next one', async () => {
    await press('Open "owl"')
    await change('in the snow')
    type('textarea', 'at night')
    await run(() => deliver('in the snow'))
    expect(at()).toBe('#/gallery/owl')
    expect(find<HTMLTextAreaElement>('textarea').value).toBe('at night')
})

test('two changes at once both show that they are on their way, and the first one that lands shows', async () => {
    await press('Open "owl"')
    await change('in the snow')
    await change('at night')
    expect(changing()).toEqual([
        expect.stringContaining('in the snow'),
        expect.stringContaining('at night'),
    ])

    await run(() => deliver('at night'))
    expect(isLayer('at night')).toBe(true)
    expect(changing()).toEqual([expect.stringContaining('in the snow')])
})

test('a change that lands while someone looks at another picture is told', async () => {
    await press('Open "owl"')
    await change('in the snow')
    await strike('ArrowRight')
    await run(() => deliver('in the snow'))
    expect(at()).toBe('#/gallery/elk')
    expect(notice()?.textContent).toContain('Your picture is ready')

    await press('Open', notice())
    expect(at()).not.toBe('#/gallery/elk')
})

test('holding M shows the original, and a tap on it is a letter', async () => {
    await saveCreations([record('snow', { rootId: 'owl', parentId: 'owl', version: 2 })])
    closeApp()
    await openApp('/gallery/snow', { vault: vaultWith(['google']) })
    expect(isLayer('owl')).toBe(false)

    await strike('m')
    await vi.waitFor(() => expect(isLayer('owl')).toBe(true))
    await liftM()
    await vi.waitFor(() => expect(isLayer('owl')).toBe(false))
    expect(find<HTMLTextAreaElement>('textarea').value).toBe('')

    await strike('m')
    await liftM()
    expect(find<HTMLTextAreaElement>('textarea').value).toBe('m')
})
