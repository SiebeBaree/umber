import { useCallback, useMemo, useState, type RefObject } from 'react'

import type { ComposerSource } from '../create/source'
import { useSetFavorite } from '../gallery/gallery-actions'
import { useGallery } from '../gallery/gallery-context'
import { clipIn, useBeginEdit } from './use-editing'
import { usePlace, type Place } from './use-place'
import { useReuse } from './use-reuse'
import type { Opened } from './viewer-context'

function togglePlaying(clip: HTMLVideoElement | null) {
    if (clip?.paused === true) {
        // One that is refused just stays paused, and shows it.
        clip.play().catch(() => null)
    } else {
        clip?.pause()
    }
}

/** Everything that can be done with the one on show, by key or by button. */
export interface ViewerActions {
    readonly walk: (by: -1 | 1) => void
    readonly turn: (by: -1 | 1) => void
    /** One of the compared results, counted from zero. */
    readonly pick: (index: number) => void
    readonly favorite: () => void
    readonly reuse: () => void
    readonly edit: () => void
    readonly takeFrame: () => void
    readonly playOrPause: () => void
    readonly remove: () => void
    readonly undo: () => void
}

export interface Viewing extends Place {
    /** Set while the composer is there, and about the picture on show. */
    readonly source: ComposerSource | null
    readonly stopEditing: () => void
    readonly detailsOpen: boolean
    readonly setDetailsOpen: (open: boolean) => void
    readonly actions: ViewerActions
}

/** What the viewer shows and everything it can do, for its buttons and its keys alike. */
export function useViewing(opened: Opened, stage: RefObject<HTMLElement | null>): Viewing {
    const { undo } = useGallery()
    const [begun, setBegun] = useState<ComposerSource | null>(null)
    const [detailsOpen, setDetailsOpen] = useState(false)
    const place = usePlace(opened, begun !== null, stage)
    const { current, go, remove, row, turn, walk } = place
    // A composer is about one picture. Going to another one puts it away.
    const source = begun?.parentId === current.id ? begun : null

    if (begun !== source) {
        setBegun(source)
    }

    const edit = useBeginEdit(place, stage, setBegun)
    const stopEditing = useCallback(() => setBegun(null), [])
    const reuse = useReuse(current)
    const setFavorite = useSetFavorite()

    const actions = useMemo<ViewerActions>(
        () => ({
            walk,
            turn,
            pick: (index) => {
                const result = row.compared[index]

                if (result !== undefined) {
                    go(result.id)
                }
            },
            favorite: () => setFavorite(current.id, current.favorite !== true),
            reuse,
            edit,
            takeFrame: () => {
                if (current.kind === 'video') {
                    edit()
                }
            },
            playOrPause: () => togglePlaying(clipIn(stage)),
            remove,
            undo,
        }),
        [current, edit, go, remove, reuse, row.compared, setFavorite, stage, turn, undo, walk],
    )

    return { ...place, source, stopEditing, detailsOpen, setDetailsOpen, actions }
}
