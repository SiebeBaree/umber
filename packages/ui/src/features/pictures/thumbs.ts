import { useEffect, useSyncExternalStore } from 'react'

import { canvasOf } from '../../lib/canvas-of'
import { createSignal } from '../../lib/signal'
import { urlOf } from '../../lib/url-of'
import { readStore, writeStores } from '../gallery/local-db'
import type { Creation } from '../gallery/records'
import { clipAt } from './clip-frame'

/**
 * Small copies of the pictures, which is what the gallery draws. A wall of full
 * files would keep the computer busy for as long as someone scrolls. A copy is
 * made the first time its picture is on screen, so pictures from before there
 * were copies get theirs too, and then it is stored for good.
 */

/** Twice as high as the highest row of the gallery, for a sharp screen. */
const HEIGHT = 420

/** How many are made at once. More would be felt in the scrolling. */
const AT_ONCE = 2

/** Every copy there is by now. Where making one failed, the picture itself, and nothing for a video. */
const ready = new Map<string, Blob | null>()

/** The ones on screen without a copy, the latest first: that is what someone looks at. */
let waiting: readonly Creation[] = []
/** How many of those came in at this very moment. They keep their own order, from the top down. */
let justIn = 0
const working = new Set<string>()

const made = createSignal()

async function make({ image, kind }: Creation): Promise<Blob> {
    const still = await createImageBitmap(kind === 'image' ? image : await clipAt(image), {
        resizeHeight: HEIGHT,
        resizeQuality: 'high',
    })
    const canvas = canvasOf(still, still)
    still.close()

    return canvas.convertToBlob({ type: 'image/webp', quality: 0.86 })
}

/** Stores a copy, unless its picture was erased while it was being made. */
function keep(id: string, image: Blob): Promise<void> {
    return writeStores(['creations', 'thumbs'], (store) => {
        const stored = store('creations').getKey(id)

        stored.addEventListener('success', () => {
            if (stored.result !== undefined) {
                store('thumbs').put({ id, image })
            }
        })
    })
}

async function find(creation: Creation): Promise<Blob | null> {
    try {
        const stored = await readStore<{ readonly image: Blob } | undefined>('thumbs', (store) =>
            store.get(creation.id),
        )

        if (stored) {
            return stored.image
        }

        const copy = await make(creation)
        // One that does not fit on the disk is made again next time.
        void keep(creation.id, copy).catch(() => null)

        return copy
    } catch {
        return creation.kind === 'image' ? creation.image : null
    }
}

async function work() {
    // One picture can be asked for in several places.
    const next = waiting.find(({ id }) => !working.has(id) && !ready.has(id))

    if (next === undefined || working.size === AT_ONCE) {
        return
    }

    working.add(next.id)
    ready.set(next.id, await find(next))
    working.delete(next.id)
    made.announce()
    void work()
}

/** Asks for a copy. Whoever scrolls on before it was their turn takes it back. */
function want(creation: Creation) {
    waiting = waiting.toSpliced(justIn, 0, creation)
    justIn += 1
    queueMicrotask(() => {
        justIn = 0
        void work()
    })

    return () => {
        waiting = waiting.filter((each) => each !== creation)
    }
}

/** Where the small copy of a creation is, or undefined for as long as there is none. */
export function useThumb(creation: Creation): string | undefined {
    const thumb = useSyncExternalStore(made.subscribe, () => ready.get(creation.id))
    const isMissing = thumb === undefined

    useEffect(() => (isMissing ? want(creation) : undefined), [creation, isMissing])

    return thumb ? urlOf(thumb) : undefined
}
