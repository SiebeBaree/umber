import type { Host } from '@umber/ui'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { saveCreations } from '../packages/ui/src/features/gallery/creations-db'
import type { LibraryBridge } from '../packages/ui/src/features/library/contract'
import { closeApp, find, openApp, press, record, strike } from './app'

/** Saving asks where to, and only says so when something was saved. */

const choosePlace = vi.fn<LibraryBridge['choosePlace']>()
const saveAs = vi.fn<LibraryBridge['saveAs']>()
const saveCopy = vi.fn<LibraryBridge['saveCopy']>()
const showCopy = vi.fn<LibraryBridge['showCopy']>()
const host: Host = {
    library: {
        folder: () => Promise.resolve('~/Pictures/Umber'),
        chooseFolder: () => Promise.resolve('~/Pictures/Umber'),
        openFolder: () => Promise.resolve(),
        missing: () => Promise.resolve([]),
        save: () => Promise.resolve(true),
        trash: () => Promise.resolve(),
        trashAll: () => Promise.resolve(),
        saveAs,
        choosePlace,
        saveCopy,
        showCopy,
    },
}

const says = (words: string) => document.body.textContent.includes(words)

beforeEach(async () => {
    vi.resetAllMocks()
    await saveCreations([record('fox'), record('owl')])
    await openApp('/gallery', { host })
    await strike('a', { metaKey: true })
})

afterEach(closeApp)

test('a selection is saved where someone says, and can be shown there', async () => {
    choosePlace.mockResolvedValue('the desktop')
    await press('Save', find('[data-bar]'))

    expect(saveCopy.mock.calls.map(([place, { id }]) => [place, id]).toSorted()).toEqual([
        ['the desktop', 'fox'],
        ['the desktop', 'owl'],
    ])
    expect([says('Saved 2 pictures'), says('Find a picture')]).toEqual([true, false])

    await press('Show')
    expect(showCopy).toHaveBeenCalledWith('the desktop')
})

test('someone who picks no place keeps the selection', async () => {
    choosePlace.mockResolvedValue(null)
    await press('Save', find('[data-bar]'))

    expect(saveCopy).not.toHaveBeenCalled()
    expect([says('Saved'), says('2 pictures')]).toEqual([false, true])
})

test('one that will not go does not stop the others, and is all there is to try again', async () => {
    choosePlace.mockResolvedValue('the desktop')
    saveCopy.mockRejectedValueOnce(new Error('unreadable'))
    await press('Save', find('[data-bar]'))

    expect(saveCopy).toHaveBeenCalledTimes(2)
    expect([says('Saved 1 of 2 pictures'), says('Umber could not save the rest.')]).toEqual([
        true,
        true,
    ])
    // It waits until someone has read it.
    await press('Dismiss "Saved 1 of 2 pictures"')

    const [[, refused] = []] = saveCopy.mock.calls
    await press('Save', find('[data-bar]'))
    expect(saveAs.mock.calls.map(([{ id }]) => id)).toEqual([refused?.id])
})

test('a place that cannot be written says so', async () => {
    choosePlace.mockResolvedValue('the desktop')
    saveCopy.mockRejectedValue(new Error('disk full'))
    await press('Save', find('[data-bar]'))

    expect([says('Umber could not save there'), says('2 pictures')]).toEqual([true, true])
})
