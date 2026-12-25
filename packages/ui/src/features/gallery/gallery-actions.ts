import { useCallback, useEffect, useMemo, useRef } from 'react'

import { useShortcut, type Shortcut } from '../../lib/use-shortcut'
import { useViewer } from '../viewer/viewer-context'
import { useGallery } from './gallery-context'
import type { SelectRequest, TileActions } from './tile-controls'
import type { GalleryEntries, GalleryEntry } from './use-gallery-entries'
import { useGalleryWrites } from './use-gallery-writes'
import type { Selection } from './use-selection'

/**
 * What the gallery page *does*, which is opening a creation, deleting and undoing
 * it, and the keyboard that drives both. Kept here so the page itself is just the
 * wall and the surfaces floating over it.
 */

/**
 * Opens a creation in the viewer, which walks on through the rest of the wall as
 * it stands: what a search found, or everything. The function never changes, so
 * a wall of tiles is not drawn again for it.
 */
export function useOpenEntry(entries: readonly GalleryEntry[]): (id: string) => void {
    const { open } = useViewer()
    const wall = useRef(entries)

    useEffect(() => {
        wall.current = entries
    })

    return useCallback(
        (id: string) => {
            const creations = wall.current.filter((entry) => entry.kind !== 'pending')
            const creation = creations.find((entry) => entry.id === id)

            if (creation !== undefined) {
                open(creation, creations)
            }
        },
        [open],
    )
}

export function useSetFavorite(): TileActions['setFavorite'] {
    const { patch } = useGalleryWrites()

    return useCallback(
        (id, favorite) => void patch([id], { favorite: favorite || undefined }),
        [patch],
    )
}

export function useTileActions(open: (id: string) => void, select: SelectRequest): TileActions {
    const { putBack, remove } = useGallery()
    const { deleteForGood } = useGalleryWrites()
    const setFavorite = useSetFavorite()

    return useMemo(
        () => ({ open, select, setFavorite, remove, putBack, deleteForGood }),
        [deleteForGood, open, putBack, remove, select, setFavorite],
    )
}

/** ⌘⌫, the system gesture for "throw this away". */
const DELETE_CREATION: Shortcut = { key: 'Backspace', meta: true }

const UNDO_DELETE: Shortcut = { key: 'z', meta: true }

/** ⌘A sweeps the whole wall into the selection. */
const SELECT_ALL: Shortcut = { key: 'a', meta: true }

/** Escape backs out of one thing at a time: the selection, then the search. */
const BACK_OUT: Shortcut = { key: 'Escape' }

/**
 * Which creation the keyboard is on: the tile holding focus, found by walking
 * up from wherever focus actually sits — the tile's own open button, or one of
 * the controls over the picture.
 */
function focusedCreationId(): string | null {
    const active = document.activeElement

    if (!(active instanceof HTMLElement)) {
        return null
    }

    return active.closest<HTMLElement>('[data-creation-id]')?.dataset.creationId ?? null
}

/**
 * The gallery's keyboard, while `atWall`: with a creation open in the viewer the
 * keys are the viewer's. ⌘⌫ deletes the most deliberate thing on screen, which is
 * the live selection, else the tile holding focus. It does nothing in the trash,
 * where deleting has no undo.
 */
export function useGalleryShortcuts(
    { entries, inTrash }: GalleryEntries,
    selection: Selection,
    atWall: boolean,
): void {
    const { remove, search, setSearch, undo } = useGallery()

    const removeCurrent = useCallback(() => {
        const focused = focusedCreationId()

        if (selection.active) {
            remove(selection.ids)
        } else if (focused !== null) {
            remove([focused])
        }
    }, [remove, selection])

    const backOut = useCallback(() => {
        if (selection.active) {
            selection.clear()
        } else {
            setSearch(null)
        }
    }, [selection, setSearch])

    useShortcut(DELETE_CREATION, removeCurrent, atWall && !inTrash)
    useShortcut(UNDO_DELETE, undo, atWall)
    useShortcut(SELECT_ALL, selection.selectAll, atWall && entries.length > 0)
    useShortcut(BACK_OUT, backOut, atWall && (selection.active || search !== null))
}
