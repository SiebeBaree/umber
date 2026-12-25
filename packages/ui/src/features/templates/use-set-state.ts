import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useGallery } from '../gallery/gallery-context'
import { photoUrls, withoutDeleted, withShot, type Shot, type ShotSet } from './template-set'

/** The set without the pictures deleted from the gallery. */
function useShown<Set extends ShotSet>(held: Set | null): Set | null {
    const { creations } = useGallery()
    const gone = creations?.gone

    return useMemo(
        () => (held === null || gone === undefined ? held : withoutDeleted(held, gone)),
        [gone, held],
    )
}

/**
 * The set and the one door into changing it. `commit` keeps a ref in step, so
 * renders landing out of order each see the others, and revokes the URL of any
 * photo that just left the set.
 *
 * `set` leaves out what was deleted from the gallery. The ref still has it, so
 * a picture that is put back returns to its place, and the rest of a website
 * can still be made again from a main picture that was deleted. That is why a
 * change builds on what `change` hands over and never on `set`.
 */
export function useSetState<Set extends ShotSet>() {
    const [held, setHeld] = useState<Set | null>(null)
    const set = useShown(held)
    const setRef = useRef<Set | null>(null)

    const commit = useCallback((next: Set | null) => {
        const kept = photoUrls(next)

        for (const url of photoUrls(setRef.current)) {
            if (!kept.has(url)) {
                URL.revokeObjectURL(url)
            }
        }

        setRef.current = next
        setHeld(next)

        return next
    }, [])

    /** Changes the current set, if there is one, and returns what it became. Null ends the set. */
    const change = useCallback(
        (update: (current: Set) => Set | null) =>
            setRef.current === null ? null : commit(update(setRef.current)),
        [commit],
    )

    const changeShot = useCallback(
        (id: string, update: (shot: Shot) => Shot) => {
            change((current) => withShot(current, id, update))
        },
        [change],
    )

    // Leaving the app is the one moment every photo URL goes at once.
    useEffect(
        () => () => {
            commit(null)
        },
        [commit],
    )

    return useMemo(
        () => ({ set, setRef, commit, change, changeShot }),
        [set, commit, change, changeShot],
    )
}

export type SetState<Set extends ShotSet> = ReturnType<typeof useSetState<Set>>
