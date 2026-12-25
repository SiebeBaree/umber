import { useNotifications } from '../notifications/notifications-context'
import { deleteCreations, patchCreations } from './creations-db'
import type { CreationPatch } from './records'

/**
 * The changes someone can make to stored creations. Each resolves with whether
 * it was stored, and says so on screen when it was not.
 */
export function useGalleryWrites() {
    const { notify } = useNotifications()

    const stored = async (change: Promise<void>) => {
        try {
            await change

            return true
        } catch {
            notify({ title: 'Umber could not change your gallery', body: 'Your disk may be full.' })

            return false
        }
    }

    return {
        patch: (ids: readonly string[], patch: CreationPatch) => stored(patchCreations(ids, patch)),
        deleteForGood: (ids: readonly string[]) => stored(deleteCreations(ids)),
    }
}
