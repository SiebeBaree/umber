import { Blob, File } from 'node:buffer'

import { indexedDB } from 'fake-indexeddb'
import { beforeEach } from 'vitest'

/**
 * The database that jsdom does not have. It keeps copies of the files it is given,
 * which Node can make of its own files and not of the ones of jsdom.
 */
Object.assign(globalThis, { Blob, File, indexedDB })

/** Every test starts without a gallery. An app that still has it open lets go, as it does for a newer Umber. */
beforeEach(
    () =>
        new Promise((resolve) => {
            indexedDB.deleteDatabase('umber').addEventListener('success', resolve)
        }),
)
