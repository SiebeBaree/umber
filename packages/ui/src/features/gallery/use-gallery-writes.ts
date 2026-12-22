import { useMemo } from 'react'

import { useNotifications } from '../notifications/notifications-context'
import { deleteCreations, patchCreations, type CreationPatch } from './creations-db'

/**
 * The changes someone can make to stored creations. Each resolves with whether
 * it was stored, and says so on screen when it was not.
 */
export function useGalleryWrites() {
    const { notify } = useNotifications()

    return useMemo(() => {
        const stored = async (change: Promise<void>) => {
            try {
                await change

                return true
            } catch {
                notify('Umber could not change your gallery', 'Your disk may be full.')

                return false
            }
        }

        return {
            patch: (ids: readonly string[], patch: CreationPatch) =>
                stored(patchCreations(ids, patch)),
            deleteForGood: (ids: readonly string[]) => stored(deleteCreations(ids)),
        }
    }, [notify])
}
