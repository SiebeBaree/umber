import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import {
    allCreations,
    patchCreations,
    saveCreations,
} from '../packages/ui/src/features/gallery/creations-db'
import { FOLDERS_KEY } from '../packages/ui/src/features/gallery/folders'
import { closeApp, find, openApp, press, record, strike, submit, type } from './app'

/** Putting a selection in a folder, when the disk takes it and when it does not. */

vi.mock('../packages/ui/src/features/gallery/creations-db', { spy: true })

const selected = () => document.querySelectorAll('[aria-pressed="true"][aria-label^="Select"]')
const folders = async () => (await allCreations()).map(({ folder }) => folder)

beforeEach(async () => {
    await saveCreations([record('one'), record('two', { folder: 'Launch' })])
    await openApp('/gallery')
    await strike('a', { metaKey: true })
    expect(selected()).toHaveLength(2)
    await press('Folder')
})

afterEach(closeApp)

test('a selection goes in a folder, and is done with', async () => {
    await press('Launch', find('[role="dialog"]'))

    expect(await folders()).toEqual(['Launch', 'Launch'])
    expect(selected()).toHaveLength(0)
    expect(document.body.textContent).toContain('Put in Launch')
})

test('filing that is not stored says so', async () => {
    vi.mocked(patchCreations).mockRejectedValueOnce(new Error('disk full'))
    await press('Launch', find('[role="dialog"]'))

    expect(await folders()).toEqual([undefined, 'Launch'])
    expect(document.body.textContent).toContain('Umber could not change your gallery')
})

test('a new name that only differs in capitals is the folder that is there', async () => {
    type('[aria-label="Name of the folder"]', 'launch')
    await submit('form')

    expect(await folders()).toEqual(['Launch', 'Launch'])
    expect(localStorage.getItem(FOLDERS_KEY)).toBeNull()
})
