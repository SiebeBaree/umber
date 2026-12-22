import { useCallback } from 'react'

import { useHost } from '../host/host-context'
import { saveToLibrary } from '../library/save-to-library'
import { useNotifications } from '../notifications/notifications-context'
import { getCreation } from './creations-db'

/** What the system calls the place its files are shown in. */
export function revealLabel(): string {
    if (navigator.userAgent.includes('Mac')) {
        return 'Show in Finder'
    }

    return navigator.userAgent.includes('Windows') ? 'Show in Explorer' : 'Show in folder'
}

/**
 * Shows a creation's file on disk, writing it there first when it was made before
 * the folder existed. Undefined where the app has no folder.
 */
export function useReveal(): ((id: string) => void) | undefined {
    const { library } = useHost()
    const { notify } = useNotifications()

    const reveal = useCallback(
        async (id: string) => {
            if (library === undefined || (await library.reveal(id))) {
                return
            }

            const record = await getCreation(id)

            if (record !== undefined) {
                await saveToLibrary(library, record)
                await library.reveal(id)
            }
        },
        [library],
    )

    const show = useCallback(
        (id: string) => {
            reveal(id).catch(() =>
                notify('Umber could not open the file', 'Check the folder in Settings.'),
            )
        },
        [notify, reveal],
    )

    return library === undefined ? undefined : show
}
