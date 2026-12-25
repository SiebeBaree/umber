import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'

import { isInFront } from '../../lib/in-front'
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
    /** What the current one was made from, while that is still there. */
    readonly parent: Creation | undefined
    readonly go: (id: string) => void
    /** To the previous or next one on the page behind. */
    readonly walk: (by: -1 | 1) => void
    /** To the version before or after this one. */
    readonly turn: (by: -1 | 1) => void
    /** Deletes the one on show, which leads on to the next. */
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

interface Following extends Pick<Place, 'current' | 'go' | 'row'> {
    readonly anchor: string
    readonly pool: Pool
    readonly siblings: readonly Creation[]
    readonly busy: boolean
    readonly stage: RefObject<HTMLElement | null>
}

/**
 * Goes along with what happens to the pictures: on from the one on show once it
 * is gone, to the first result of a run made from it, and back to one deleted
 * here that was put back. Nobody is taken away from a prompt they are writing, so
 * `busy` lets those last two pass, and so does a menu or a dialog over the
 * `stage`: what is chosen there is for the picture it was opened on.
 */
function useFollow({ anchor, busy, current, go, pool, row, siblings, stage }: Following) {
    const { close } = useViewer()
    const { jobs } = useGeneration()
    const deleted = useRef(new Set<string>())
    const before = useRef({ jobs, pool })

    useEffect(() => {
        const last = before.current
        before.current = { jobs, pool }

        if (last.pool.has(current.id) && !pool.has(current.id)) {
            const next = afterDeleting(anchor, siblings, row, pool)

            if (next === undefined) {
                close()
            } else {
                go(next.id)
            }

            return
        }

        const wasRunning = (id: string) =>
            last.jobs.some((job) => job.id === id && job.status === 'running')
        const landed = jobs.flatMap((job) =>
            job.status === 'done' && job.parentId === current.id && wasRunning(job.id)
                ? job.outputs
                : [],
        )[0]
        const returned = [...deleted.current].find((id) => pool.has(id) && !last.pool.has(id))
        const arrived = landed?.id ?? returned

        if (arrived !== undefined && !busy && isInFront(stage.current)) {
            go(arrived)
        }
    }, [anchor, busy, close, current.id, go, jobs, pool, row, siblings, stage])

    return deleted
}

/** Where the viewer is, and every way to somewhere else. */
export function usePlace(
    opened: Opened,
    busy: boolean,
    stage: RefObject<HTMLElement | null>,
): Place {
    const { siblings } = opened
    const { remove: moveToTrash } = useGallery()
    const pool = usePool(siblings)
    const { anchor, go, id } = usePosition(opened)
    const current = useCurrent(id, pool, opened.creation)
    const row = useMemo(() => rowOf(current, pool), [current, pool])
    const deleted = useFollow({ anchor, busy, current, go, pool, row, siblings, stage })

    const walk = useCallback(
        (by: -1 | 1) => go((beside(siblings, anchor, by, pool) ?? current).id),
        [anchor, current, go, pool, siblings],
    )

    const turn = useCallback(
        (by: -1 | 1) => go((beside(row.versions, current.id, by, pool) ?? current).id),
        [current, go, pool, row.versions],
    )

    const remove = useCallback(() => {
        deleted.current.add(current.id)
        moveToTrash([current.id])
    }, [current.id, deleted, moveToTrash])

    const parent = current.parentId === undefined ? undefined : pool.get(current.parentId)

    return { current, row, parent, go, walk, turn, remove }
}
