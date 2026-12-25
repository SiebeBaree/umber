import { useEffect, useEffectEvent, type ReactNode } from 'react'

import { requiredContext } from '../../lib/required-context'
import { useGeneration } from '../generate/generation-context'
import { useHost } from '../host/host-context'
import { emptyOldTrash } from './creations-db'
import { useCreations, withOutputs, type Creations } from './use-creations'
import { useTrash, type Trash } from './use-trash'

/**
 * The gallery as the whole app shares it: what there is, and how to delete it and
 * get it back. It outlives the gallery page, so an undo still works from the page
 * someone moved on to.
 *
 * Other changes go through `useGalleryWrites`. Whatever is stored shows up here
 * by itself.
 */
interface GalleryApi extends Creations, Trash {}

const [GalleryContext, useGallery] = requiredContext<GalleryApi>('the gallery')

export { useGallery }

/** Throws out what was deleted long ago, with the files that would not leave the folder then. */
function useEmptyOldTrash() {
    const { library } = useHost()
    const empty = useEffectEvent(async () => {
        const ids = await emptyOldTrash()

        if (ids.length > 0) {
            await library?.trash(ids)
        }
    })

    useEffect(() => {
        // Whatever cannot be thrown out now is tried again on the next start.
        empty().catch(() => null)
    }, [])
}

export function GalleryProvider({ children }: { readonly children: ReactNode }) {
    const stored = useCreations()
    const { jobs } = useGeneration()
    const creations = withOutputs(stored, jobs)
    const trash = useTrash(creations)

    useEmptyOldTrash()

    return <GalleryContext value={{ ...creations, ...trash }}>{children}</GalleryContext>
}
