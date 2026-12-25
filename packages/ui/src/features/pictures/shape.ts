import { useSyncExternalStore } from 'react'

import { createSignal } from '../../lib/signal'
import { ratioOf } from '../create/catalog'
import type { Creation } from '../gallery/records'

/**
 * How wide a picture really is for its height. A model can come back with a
 * shape that is not quite the one it was asked for, and only the file knows.
 */
const shapes = new Map<string, number>()

/** Closer than this nobody sees a difference, so nothing moves for it. */
const TOLERANCE = 0.01

const noted = createSignal()

/** Notes the shape of a picture that was just loaded. */
export function noteShape(id: string, width: number, height: number): void {
    if (height > 0 && !shapes.has(id)) {
        shapes.set(id, width / height)
        noted.announce()
    }
}

/** The real shape of a creation once it is known, and until then the one it was asked for. */
export function useShape({ id, ratio }: Creation): number {
    const asked = ratioOf(ratio)
    const real = useSyncExternalStore(noted.subscribe, () => shapes.get(id))

    return real === undefined || Math.abs(real / asked - 1) < TOLERANCE ? asked : real
}
