import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useGallery } from '../gallery/gallery-context'
import type { Creation } from '../gallery/records'
import { NOTHING } from '../gallery/use-creations'
import { useGeneration } from '../generate/generation-context'
import { afterDeleting, beside, poolOf, rowOf, type Pool, type Row } from './place'
import { useViewer, type Opened } from './viewer-context'

export interface Place {
    /** The one on show. */
    readonly current: Creation
    readonly row: Row
    readonly pool: Pool
    /** What the current one was made from, while that is still there. */
    readonly parent: Creation | undefined
    readonly go: (id: string) => void
    /** To the previous or next one on the page behind. */
    readonly walk: (by: -1 | 1) => void
    /** To the version before or after this one. */
    readonly turn: (by: -1 | 1) => void
    /** Deletes the one on show and moves on, or closes after the last. */
    readonly remove: () => void
}

/** Everything there is to show right now. */
function usePool(siblings: readonly Creation[]): Pool {
    const { creations } = useGallery()
    const { jobs } = useGeneration()

    return useMemo(() => poolOf(siblings, jobs, creations ?? NOTHING), [creations, jobs, siblings])
}

/** The one with this id as it is now, and as it last was once it is gone and the viewer fades out. */
function useCurrent(id: string, pool: Pool, first: Creation): Creation {
    const live = pool.get(id)
    const [shown, setShown] = useState(first)

    if (live !== undefined && live !== shown) {
        setShown(live)
    }

    return live ?? shown
}

/**
 * Goes to what was waited for here: the first result of a run made from the
 * picture on show, and a picture deleted here that was put back. Nobody is
 * taken away from a prompt they are writing, so `busy` lets them pass.
 */
function useArrivals(current: Creation, pool: Pool, busy: boolean, go: (id: string) => void) {
    const { jobs } = useGeneration()
    const deleted = useRef(new Set<string>())
    const before = useRef({ jobs, pool })

    useEffect(() => {
        const last = before.current
        before.current = { jobs, pool }

        const wasRunning = (id: string) =>
            last.jobs.some((job) => job.id === id && job.status === 'running')
        const landed = jobs.flatMap((job) =>
            job.status === 'done' && job.parentId === current.id && wasRunning(job.id)
                ? job.outputs
                : [],
        )[0]
        const returned = [...deleted.current].find((id) => pool.has(id) && !last.pool.has(id))
        const arrived = landed?.id ?? returned

        if (arrived !== undefined && !busy) {
            go(arrived)
        }
    }, [busy, current.id, go, jobs, pool])

    return deleted
}

/**
 * The one on show, and the last one that is on the page itself: a version made
 * here is not, and Left and Right go on from where it was made.
 */
function usePosition({ creation, siblings }: Opened) {
    const [id, setId] = useState(creation.id)
    const [anchor, setAnchor] = useState(creation.id)

    const go = useCallback(
        (next: string) => {
            setId(next)

            if (siblings.some((sibling) => sibling.id === next)) {
                setAnchor(next)
            }
        },
        [siblings],
    )

    return { anchor, go, id }
}

/** Where the viewer is, and every way to somewhere else. */
export function usePlace(opened: Opened, busy: boolean): Place {
    const { siblings } = opened
    const { close } = useViewer()
    const { remove: moveToTrash } = useGallery()
    const pool = usePool(siblings)
    const { anchor, go, id } = usePosition(opened)
    const current = useCurrent(id, pool, opened.creation)
    const row = useMemo(() => rowOf(current, siblings, pool), [current, pool, siblings])
    const deleted = useArrivals(current, pool, busy, go)

    const walk = useCallback(
        (by: -1 | 1) => go((beside(siblings, anchor, by, pool) ?? current).id),
        [anchor, current, go, pool, siblings],
    )

    const turn = useCallback(
        (by: -1 | 1) => go((beside(row.versions, current.id, by, pool) ?? current).id),
        [current, go, pool, row.versions],
    )

    const remove = useCallback(() => {
        const next = afterDeleting(current, anchor, siblings, row, pool)

        deleted.current.add(current.id)
        moveToTrash([current.id])

        if (next === undefined) {
            close()
        } else {
            go(next.id)
        }
    }, [anchor, close, current, deleted, go, moveToTrash, pool, row, siblings])

    const parent = current.parentId === undefined ? undefined : pool.get(current.parentId)

    return { current, row, pool, parent, go, walk, turn, remove }
}
