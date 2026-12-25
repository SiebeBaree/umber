import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { allCreations, saveCreations } from '../packages/ui/src/features/gallery/creations-db'
import { closeApp, find, openApp, press, record, run, strike, submit, type, vaultWith } from './app'
import { deliver } from './fake-engine'

/** The gallery as a page: its tabs, and what it says when something is off. */

vi.mock('../packages/ui/src/features/gallery/creations-db', { spy: true })
vi.mock('../packages/ui/src/features/generate/engine', () => import('./fake-engine'))

const tab = () => find('[role="tab"][aria-selected="true"]').textContent
const pictures = () => document.querySelectorAll('[data-hold]').length

/** The first two on the wall, by what they are of. */
const wall = () =>
    Array.from(
        document.querySelectorAll('button[aria-label^="Open "]'),
        ({ ariaLabel }) => ariaLabel,
    ).slice(0, 2)

beforeEach(() => saveCreations([record('fox'), record('owl', { folder: 'Launch' })]))

afterEach(closeApp)

test('a gallery that cannot be read does not say that it is empty, and can be tried again', async () => {
    vi.mocked(allCreations).mockRejectedValue(new Error('locked'))
    await openApp('/gallery')
    expect(document.body.textContent).toContain('Your pictures are still on this computer.')
    expect(document.body.textContent).not.toContain('Everything you make lands here.')

    vi.mocked(allCreations).mockRestore()
    await press('Try again')
    expect(pictures()).toBe(2)
})

test('a folder goes with its last picture, and then all of them show', async () => {
    await openApp('/gallery')
    await press('Launch')
    expect([tab(), pictures()]).toEqual(['Launch', 1])

    await strike('a', { metaKey: true })
    await strike('Backspace')
    expect([tab(), pictures()]).toEqual(['All', 1])

    // Undo brings the folder back too. It works from the search field, as long as that is empty.
    find('[aria-label="Find a picture"]').focus()
    await strike('z', { metaKey: true })
    expect([tab(), pictures()]).toEqual(['Launch', 1])
})

test('a picture lands where it was waited for, also when a later one is done first', async () => {
    await openApp('/', { vault: vaultWith(['google']) })

    for (const prompt of ['a harbour', 'a lighthouse']) {
        type('textarea', prompt)
        find('textarea').focus()
        // The second one is asked for after the first one.
        // oxlint-disable-next-line no-await-in-loop
        await strike('Enter')
        // oxlint-disable-next-line no-await-in-loop
        await press('New')
    }

    await press('Gallery')
    expect(wall()).toEqual(['Open "a lighthouse"', 'Open "a harbour"'])

    await run(() => deliver('a lighthouse'))
    expect(wall()).toEqual(['Open "a lighthouse"', 'Open "a harbour"'])
    await run(() => deliver('a harbour'))
    expect(wall()).toEqual(['Open "a lighthouse"', 'Open "a harbour"'])
})

test('a folder is not called what another tab is called already', async () => {
    await openApp('/gallery')
    await press('New folder')
    type('[aria-label="Name of the folder"]', 'deleted')
    await submit('form')
    expect(document.body.textContent).toContain('The gallery has a tab called deleted')

    type('[aria-label="Name of the folder"]', 'Drafts')
    await submit('form')
    expect(tab()).toBe('Drafts')
})

test('a new folder takes what is selected along', async () => {
    await openApp('/gallery')
    await press('Select "fox"')
    await press('New folder')
    type('[aria-label="Name of the folder"]', 'Drafts')
    await submit('form')

    expect([tab(), pictures()]).toEqual(['Drafts', 1])
    expect((await allCreations()).map(({ folder }) => folder)).toEqual(['Drafts', 'Launch'])
})

test('in Deleted a click selects, Enter leads nowhere, and a video is called a video', async () => {
    await saveCreations([record('elk', { deletedAt: Date.now(), kind: 'video' })])
    await openApp('/gallery')
    await press('Deleted')
    type('[aria-label="Find a picture"]', 'nothing like it')
    find('[aria-label="Find a picture"]').focus()
    await strike('Enter')
    expect([location.hash, tab()]).toEqual(['#/gallery', 'Deleted'])

    type('[aria-label="Find a picture"]', '')
    await run(() => find('[data-hold="elk"][aria-label^="Select"]').click())
    expect(find('[data-bar]').textContent).toContain('1 video')
    await press('Delete for good', find('[data-bar]'))
    expect(document.body.textContent).toContain('Delete this video for good?')
})
