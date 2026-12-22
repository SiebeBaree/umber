import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { photoUrls, withShot, type Shot, type ShotSet } from './template-set'

/**
 * The set and the one door into changing it. `commit` keeps a ref in step, so
 * renders landing out of order each see the others, and revokes the URL of any
 * photo that just left the set.
 */
export function useSetState<Set extends ShotSet>() {
    const [set, setSet] = useState<Set | null>(null)
    const setRef = useRef<Set | null>(null)

    const commit = useCallback((next: Set | null) => {
        const kept = photoUrls(next)

        for (const url of photoUrls(setRef.current)) {
            if (!kept.has(url)) {
                URL.revokeObjectURL(url)
            }
        }

        setRef.current = next
        setSet(next)
    }, [])

    /** Changes the current set, if there is one. Returning null ends the set. */
    const change = useCallback(
        (update: (current: Set) => Set | null) => {
            if (setRef.current !== null) {
                commit(update(setRef.current))
            }
        },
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
