import { useCallback, useMemo } from 'react'

import { useMarquee, type Marquee } from './marquee'
import type { Creation } from './records'
import type { SelectRequest } from './tile-controls'
import { isCreation, type GalleryEntry } from './use-gallery-entries'
import { useSelection, type Selection } from './use-selection'

export interface GallerySelection {
    readonly selection: Selection
    /** The creations behind the selection, in wall order. */
    readonly selected: readonly Creation[]
    /** A tile's ask: toggle this creation, or Shift-sweep a range onto it. */
    readonly select: SelectRequest
    /** The drag rectangle, wired to this selection. */
    readonly marquee: Marquee
}

/** The selection as the gallery page uses it: the raw state from `useSelection`,
 * bound to the creations hanging on the wall. */
export function useGallerySelection(entries: readonly GalleryEntry[]): GallerySelection {
    // The wall in display order, which is what a Shift sweep runs along.
    const creations = useMemo(
        () => entries.filter((entry) => isCreation(entry)).map(({ image }) => image),
        [entries],
    )
    const selection = useSelection(useMemo(() => creations.map(({ id }) => id), [creations]))
    const marquee = useMarquee(selection.selectedIds, selection.replace)
    const { extend, selectedIds, toggle } = selection

    const select = useCallback<SelectRequest>(
        (id, mode) => {
            if (mode === 'range') {
                extend(id)
            } else {
                toggle(id)
            }
        },
        [extend, toggle],
    )

    const selected = useMemo(
        () => creations.filter(({ id }) => selectedIds.has(id)),
        [creations, selectedIds],
    )

    return { selection, selected, select, marquee }
}
