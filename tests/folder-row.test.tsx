import type { Host } from '@umber/ui'
import { afterEach, beforeEach, expect, test } from 'vitest'

import { closeApp, find, openApp, press } from './app'

/** A folder the shell cannot get to says so, whatever was asked of it. */

const refuse = () => Promise.reject(new Error('no access'))
const host: Host = {
    library: {
        folder: () => Promise.resolve('~/Pictures/Umber'),
        chooseFolder: refuse,
        openFolder: refuse,
        missing: refuse,
        save: refuse,
        trash: refuse,
        trashAll: refuse,
        saveAs: refuse,
        choosePlace: refuse,
        saveCopy: refuse,
        showCopy: refuse,
    },
}

beforeEach(() => openApp('/settings/general', { host }))

afterEach(closeApp)

test.each([
    ['Change', 'Umber could not change your folder'],
    ['Open', 'Umber could not open your folder'],
])('%s that fails says so and keeps the folder on screen', async (label, notice) => {
    await press(label)

    expect(document.body.textContent).toContain(notice)
    expect(find('bdi').textContent).toBe('~/Pictures/Umber')
})
