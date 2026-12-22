import { useCallback, useRef } from 'react'

import type { CreationRecord } from '../gallery/records'
import { useHost } from '../host/host-context'
import { useNotifications } from '../notifications/notifications-context'
import { saveToLibrary } from './save-to-library'

/**
 * Copies what a run made to the folder, once it is safe in the gallery. It never
 * holds a run up and never fails one: the gallery has the original either way.
 *
 * A folder that cannot be written is reported once, not again for every run
 * after it, until a copy works again.
 */
export function useFolderCopies(): (records: readonly CreationRecord[]) => void {
    const { library } = useHost()
    const { notify } = useNotifications()
    const reported = useRef(false)

    return useCallback(
        (records) => {
            if (library === undefined) {
                return
            }

            const copy = async () => {
                try {
                    await Promise.all(records.map((record) => saveToLibrary(library, record)))
                    reported.current = false
                } catch {
                    if (!reported.current) {
                        reported.current = true
                        notify(
                            'Not saved to your folder',
                            `Umber could not save to ${await library.folder()}.`,
                        )
                    }
                }
            }

            void copy()
        },
        [library, notify],
    )
}
