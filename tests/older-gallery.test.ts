// @vitest-environment node
import { expect, test } from 'vitest'

import { allCreations, listUsage } from '../packages/ui/src/features/gallery/creations-db'
import { toCreation } from '../packages/ui/src/features/gallery/records'
import { runSlots } from '../packages/ui/src/features/gallery/slots'
import { runOf } from '../packages/ui/src/features/gallery/versions'

/** An update never costs anyone a picture: a gallery that an older Umber made opens as it was. */

/** A picture as Umber stored it before clips, sellers, folders and runs. */
const OLD = {
    id: 'old',
    prompt: 'a white fox',
    providerId: 'google',
    modelId: 'nano-banana-3',
    modelName: 'Nano Banana 3',
    ratio: '1:1',
    createdAt: 1,
    image: new Blob(['fox'], { type: 'image/png' }),
}

/** Makes the database the way the version before made it. */
function madeBy(version: number, stores: readonly string[]) {
    return new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('umber', version)

        request.addEventListener('upgradeneeded', () => {
            for (const store of stores) {
                request.result.createObjectStore(store, { keyPath: 'id' })
            }
        })
        request.addEventListener('success', () => {
            const transaction = request.result.transaction(stores, 'readwrite')
            transaction.objectStore('creations').put(OLD)
            transaction.addEventListener('complete', () => {
                request.result.close()
                resolve()
            })
        })
        request.addEventListener('error', () => reject(request.error))
    })
}

test.each([
    { version: 1, stores: ['creations'], usage: 1 },
    { version: 2, stores: ['creations', 'usage'], usage: 0 },
])('a gallery from version $version of the database is all still there', async (before) => {
    await madeBy(before.version, before.stores)
    const [stored, ...others] = await allCreations()

    expect(others).toEqual([])
    expect(await stored?.image.text()).toBe('fox')
    // One from before spending was kept is counted from the picture itself.
    expect(await listUsage()).toHaveLength(before.usage)

    if (stored === undefined) {
        throw new Error('The picture is gone')
    }

    // It opens too, on a page of its own.
    const creation = toCreation(stored)
    const gallery = { kept: [creation], deleted: [] }
    expect(creation).toMatchObject({ kind: 'image', via: 'google' })
    expect(runSlots(runOf(creation, gallery), [], gallery)).toMatchObject([
        { ratio: 1, creation: { id: 'old' } },
    ])
})
