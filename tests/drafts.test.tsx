import { afterEach, expect, test, vi } from 'vitest'

import { readableBy } from '../packages/ui/src/features/create/readable-by'
import { saveCreations } from '../packages/ui/src/features/gallery/creations-db'
import { GenerationError } from '../packages/ui/src/features/generate/errors'
import { closeApp, find, openApp, press, record, run, strike, type, vaultWith, visit } from './app'
import { deliver, refuse } from './fake-engine'
import { referenceImage } from './model-request'

/** What is in the bar stays with its page until it is sent, and nothing takes it away without a way back. */

vi.mock('../packages/ui/src/features/generate/engine', () => import('./fake-engine'))
vi.mock(import('../packages/ui/src/features/create/readable-by'), async (original) => ({
    ...(await original()),
    readableBy: vi.fn((_, file) => Promise.resolve(file)),
}))

const words = () => find<HTMLTextAreaElement>('textarea').value
const attached = () => document.querySelectorAll('[data-bar] button[aria-label^="Remove "]').length
const mode = () => find('[data-bar] [aria-label^="Model, shape"]').textContent

const open = (address = '/') => openApp(address, { vault: vaultWith(['google']) })

/** Pastes a picture, which attaches it wherever someone is. */
async function paste() {
    const event = new Event('paste', { bubbles: true })
    Object.assign(event, { clipboardData: { files: [referenceImage()] } })
    await run(() => window.dispatchEvent(event))
}

async function send(prompt: string) {
    type('textarea', prompt)
    find('textarea').focus()
    await strike('Enter')

    return location.hash.slice(1)
}

afterEach(closeApp)

test('every page keeps its own words, pictures and kind', async () => {
    await open()
    await paste()
    const lighthouse = await send('a lighthouse')
    await press('New')
    expect([words(), attached()]).toEqual(['', 0])

    type('textarea', 'a fox')
    await strike('m', { metaKey: true, shiftKey: true })
    const video = mode()
    await visit(lighthouse)
    expect([words(), attached()]).toEqual(['a lighthouse', 1])
    expect(mode()).not.toBe(video)
    expect(find('[aria-label^="Make it again"]')).toBeDefined()

    await press('New')
    expect([words(), attached(), mode()]).toEqual(['a fox', 0, video])
})

test('Escape on New leaves what is in the bar alone', async () => {
    await open()
    await paste()
    type('textarea', 'a fox')
    await strike('Escape')
    expect([words(), attached()]).toEqual(['a fox', 1])
})

test('what comes to nothing is back on New with its pictures', async () => {
    await open()
    await paste()
    await send('a lighthouse')
    await run(() => refuse('a lighthouse', new GenerationError('Google is busy.')))
    expect(location.hash).toBe('#/')
    expect([words(), attached()]).toEqual(['a lighthouse', 1])
})

test('what comes to nothing waits in its notice while there is something else on New', async () => {
    await open()
    await paste()
    await send('a lighthouse')
    await press('New')
    type('textarea', 'a fox')
    await run(() => refuse('a lighthouse', new GenerationError('Google is busy.')))
    expect([words(), attached()]).toEqual(['a fox', 0])

    await press('Use these words')
    expect([words(), attached()]).toEqual(['a lighthouse', 1])
    await press('Undo')
    expect([words(), attached()]).toEqual(['a fox', 0])
})

test('getting a picture ready takes nothing from someone who goes on', async () => {
    const ready = Promise.withResolvers<File>()
    vi.mocked(readableBy).mockReturnValueOnce(ready.promise)
    await open()
    await paste()
    await send('a lighthouse')
    type('textarea', 'a lighthouse at night')
    await press('Gallery')
    await run(() => ready.resolve(referenceImage()))
    expect(location.hash).toBe('#/gallery')

    await run(() => deliver('a lighthouse'))
    await press('New')
    expect([words(), attached()]).toEqual(['a lighthouse at night', 1])
})

test('getting a change ready leaves the focus of someone who went on alone', async () => {
    const ready = Promise.withResolvers<File>()
    vi.mocked(readableBy).mockReturnValueOnce(ready.promise)
    await saveCreations([record('fox')])
    await open('/gallery/fox')
    await send('in the snow')
    await visit('/gallery')

    const search = find('[aria-label="Find a picture"]')
    search.focus()
    await run(() => ready.resolve(referenceImage()))
    expect(document.activeElement).toBe(search)
})

test('the words of a run fold back for whoever leaves them as they were', async () => {
    await open()
    await send('a lighthouse')
    const field = find<HTMLTextAreaElement>('textarea')
    const isFolded = () => field.classList.contains('whitespace-nowrap')

    expect(isFolded()).toBe(true)
    await run(() => {
        field.focus()
        field.click()
    })
    expect(isFolded()).toBe(false)
    await run(() => field.blur())
    expect(isFolded()).toBe(true)
})

test('starting over with other words can be undone', async () => {
    await open()
    await paste()
    type('textarea', 'a fox')
    await press('Gallery')
    type('[aria-label="Find a picture"]', 'an owl')
    await press('Make it')
    expect([words(), attached()]).toEqual(['an owl', 0])

    await press('Undo')
    expect([words(), attached()]).toEqual(['a fox', 1])
})

test('a key in the place of the words is not sent', async () => {
    await open()
    await send(`sk-${'a1b2'.repeat(10)}`)
    expect(location.hash).toBe('#/')
    expect(document.body.textContent).toContain('That looks like a key')
})

test('what was typed about a picture is there again after a look at the next one', async () => {
    await saveCreations([record('fox', { createdAt: 2 }), record('owl')])
    await open('/gallery/fox')
    type('textarea', 'in the snow')
    find('textarea').blur()
    await strike('ArrowRight')
    expect([location.hash, words()]).toEqual(['#/gallery/owl', ''])

    await strike('ArrowLeft')
    expect(words()).toBe('in the snow')
    await send('in the snow')
    await run(() => deliver('in the snow'))
    // It lands on its new version, which has an empty bar.
    expect(location.hash).not.toBe('#/gallery/fox')
    expect(words()).toBe('')
})
