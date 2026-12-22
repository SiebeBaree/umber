import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import { emptyOldTrash } from './creations-db'
import { useCreations, type Creations } from './use-creations'
import { useTrash, type Trash } from './use-trash'

/**
 * The gallery as the whole app shares it: what is stored, and how to delete and
 * get it back. It outlives the gallery page, so an undo still works from the
 * page someone moved on to.
 *
 * Other changes go straight to `patchCreations`. Whatever is written there shows
 * up here by itself.
 */
export interface GalleryApi extends Trash {
    /** Null until the first read is in. */
    readonly creations: Creations | null
    /** What is typed in the gallery's search field, or null while it is closed. */
    readonly search: string | null
    readonly setSearch: (search: string | null) => void
}

const GalleryContext = createContext<GalleryApi | null>(null)

export function GalleryProvider({ children }: { readonly children: ReactNode }) {
    const creations = useCreations()
    const trash = useTrash()
    const [search, setSearch] = useState<string | null>(null)

    useEffect(() => {
        // Whatever cannot be thrown out now is tried again on the next start.
        emptyOldTrash().catch(() => null)
    }, [])

    const api = useMemo(
        () => ({ creations, search, setSearch, ...trash }),
        [creations, search, trash],
    )

    return <GalleryContext.Provider value={api}>{children}</GalleryContext.Provider>
}

export function useGallery(): GalleryApi {
    const api = useContext(GalleryContext)

    if (api === null) {
        throw new Error('useGallery must be used inside a GalleryProvider')
    }

    return api
}

/** How many creations are stored, the trash included. Null until the first read is in. */
export function useCreationCount(): number | null {
    const { creations } = useGallery()

    return creations === null ? null : creations.kept.length + creations.deleted.length
}

/** True once the gallery holds anything a search could find. */
export function useSearchable(): boolean {
    return (useCreationCount() ?? 0) > 0
}
