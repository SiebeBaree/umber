import { useCallback, useMemo, useState } from 'react'

import { useShortcut, type Shortcut } from '../../lib/use-shortcut'
import { deleteCreations, patchCreations } from './creations-db'
import { useGallery } from './gallery-context'
import type { Creation } from './records'
import type { SelectRequest, TileActions } from './tile-controls'
import type { GalleryEntries } from './use-gallery-entries'
import type { Selection } from './use-selection'

/**
 * What the gallery page *does* — opening a creation, deleting and undoing it,
 * and the keyboard that drives both — kept here so the page itself is just the
 * wall and the surfaces floating over it.
 */

export interface OpenImage {
    readonly image: Creation | null
    readonly open: (id: string) => void
    readonly close: () => void
    /** Deleting the open creation takes its view down with it. */
    readonly remove: (ids: readonly string[]) => void
}

/**
 * Which creation the detail view is showing, held by id rather than by value
 * so a reload behind the dialog cannot leave it pointing at a dead URL.
 */
export function useOpenImage(kept: readonly Creation[]): OpenImage {
    const { remove: moveToTrash } = useGallery()
    const [openId, open] = useState<string | null>(null)
    const image = useMemo(() => kept.find(({ id }) => id === openId) ?? null, [kept, openId])

    const close = useCallback(() => {
        open(null)
    }, [])

    const remove = useCallback(
        (ids: readonly string[]) => {
            close()
            moveToTrash(ids)
        },
        [close, moveToTrash],
    )

    return { image, open, close, remove }
}

function setFavorite(id: string, favorite: boolean): void {
    void patchCreations([id], { favorite: favorite || undefined })
}

function deleteForGood(ids: readonly string[]): void {
    void deleteCreations(ids)
}

export function useTileActions(open: (id: string) => void, select: SelectRequest): TileActions {
    const { putBack, remove } = useGallery()

    return useMemo(
        () => ({ open, select, setFavorite, remove, putBack, deleteForGood }),
        [open, putBack, remove, select],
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
 * The gallery's keyboard. ⌘⌫ deletes the most deliberate thing on screen: the
 * creation open in the detail view, else the live selection — the biggest
 * thing "delete" could mean — else the tile holding focus. It does nothing in
 * the trash, where deleting has no undo. ⌘A and Escape only answer while no
 * dialog is up: an open dialog owns the keyboard, and Escape is its way out.
 */
export function useGalleryShortcuts(
    { entries, inTrash }: GalleryEntries,
    { image, remove }: OpenImage,
    selection: Selection,
): void {
    const { search, setSearch, undo } = useGallery()
    const atWall = image === null

    const removeCurrent = useCallback(() => {
        const focused = focusedCreationId()

        if (image !== null) {
            remove([image.id])
        } else if (selection.active) {
            remove(selection.ids)
        } else if (focused !== null) {
            remove([focused])
        }
    }, [image, remove, selection])

    const backOut = useCallback(() => {
        if (selection.active) {
            selection.clear()
        } else {
            setSearch(null)
        }
    }, [selection, setSearch])

    useShortcut(DELETE_CREATION, removeCurrent, !inTrash)
    useShortcut(UNDO_DELETE, undo)
    useShortcut(SELECT_ALL, selection.selectAll, atWall && entries.length > 0)
    useShortcut(BACK_OUT, backOut, atWall && (selection.active || search !== null))
}
