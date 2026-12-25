import { useEffect, useRef } from 'react'

import { allCreations } from '../gallery/creations-db'
import type { CreationRecord } from '../gallery/records'
import { useHost } from '../host/host-context'
import { useNotifications } from '../notifications/notifications-context'
import type { LibraryBridge } from './contract'
import { copyToLibrary, libraryFile, NOT_IN_FOLDER } from './save-to-library'

/** What never got a file, because it is older than the folder or the folder could not be written. */
async function copyMissing(library: LibraryBridge) {
    const kept = (await allCreations()).filter(({ deletedAt }) => deletedAt === undefined)
    await copyToLibrary(library, await library.missing(kept.map(({ id }) => id)))
}

/** Once per start and without a word. What still does not get there is tried again on the next one. */
function useCopyMissing(library: LibraryBridge | undefined) {
    const hasStarted = useRef(false)

    useEffect(() => {
        if (library !== undefined && !hasStarted.current) {
            hasStarted.current = true
            copyMissing(library).catch(() => null)
        }
    }, [library])
}

/**
 * Copies what a run made to the folder, once it is safe in the gallery. It never
 * holds a run up and never fails one: the gallery has the original either way.
 *
 * A folder that cannot be written is reported once, not again for every run
 * after it, until a copy works again.
 */
export function useFolderCopies() {
    const { library } = useHost()
    const { notify } = useNotifications()
    const isReported = useRef(false)
    useCopyMissing(library)

    return async (records: readonly CreationRecord[]) => {
        if (library === undefined) {
            return
        }

        try {
            await Promise.all(
                records.map(async (record) => library.save(await libraryFile(record))),
            )
            isReported.current = false
        } catch {
            if (!isReported.current) {
                isReported.current = true
                notify(NOT_IN_FOLDER)
            }
        }
    }
}
