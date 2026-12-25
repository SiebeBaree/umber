import { useGallery } from '../gallery/gallery-context'
import type { Creation } from '../gallery/records'
import type { Where } from '../navigation/where'

/** The picture that is open somewhere, for as long as it is kept. */
export function useCreationAt(where: Where): Creation | undefined {
    const { kept } = useGallery()
    const id = 'piece' in where ? where.piece : undefined

    return id === undefined ? undefined : kept.find((creation) => creation.id === id)
}
