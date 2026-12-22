import { useCallback, useMemo, useRef } from 'react'

import { useHost } from '../host/host-context'
import { saveToLibrary } from '../library/save-to-library'
import { useNotifications } from '../notifications/notifications-context'
import { getCreation, patchCreations } from './creations-db'

/** How long the notice offers to undo. The trash keeps everything for thirty days after that. */
const UNDO_MS = 8000

interface Deletion {
    readonly ids: readonly string[]
    readonly notice: string
    /** Settles once the files are out of the folder, so an undo never writes them back first. */
    readonly filed: Promise<unknown>
}

export interface Trash {
    /** Deletes at once and offers to undo it. */
    readonly remove: (ids: readonly string[]) => void
    readonly putBack: (ids: readonly string[]) => void
    /** Takes back the latest deletion of this session, then the one before it. */
    readonly undo: () => void
}

/** Puts creations back in the gallery, and their files back in the folder. */
function usePutBack() {
    const { library } = useHost()
    const { notify } = useNotifications()

    return useCallback(
        async (ids: readonly string[]) => {
            await patchCreations(ids, { deletedAt: undefined })

            if (library === undefined) {
                return
            }

            try {
                // One at a time, so a large selection is never in memory at once.
                await ids.reduce(async (saved, id) => {
                    await saved
                    const record = await getCreation(id)

                    if (record !== undefined) {
                        await saveToLibrary(library, record)
                    }
                }, Promise.resolve())
            } catch {
                notify('Umber could not save to your folder', 'Check the folder in Settings.')
            }
        },
        [library, notify],
    )
}

/** Deleting without a question in front of it, because every deletion can be taken back. */
export function useTrash(): Trash {
    const { library } = useHost()
    const { dismiss, notify } = useNotifications()
    const putBack = usePutBack()
    const deletions = useRef<readonly Deletion[]>([])

    const undo = useCallback(async () => {
        const latest = deletions.current.at(-1)

        if (latest !== undefined) {
            deletions.current = deletions.current.slice(0, -1)
            dismiss(latest.notice)
            await latest.filed
            await putBack(latest.ids)
        }
    }, [dismiss, putBack])

    const remove = useCallback(
        (ids: readonly string[]) => {
            const previous = deletions.current.at(-1)

            // Only the latest can be undone from a notice, so there is only ever
            // one of them, however many pictures go in a row.
            if (previous !== undefined) {
                dismiss(previous.notice)
            }

            const notice = notify(ids.length === 1 ? 'Deleted' : `${ids.length} deleted`, null, {
                action: { label: 'Undo', run: () => void undo() },
                lifetime: UNDO_MS,
            })
            const filed = patchCreations(ids, { deletedAt: Date.now() })
                .then(() => library?.trash(ids))
                // A file that cannot be moved stays where it is.
                .catch(() => null)

            deletions.current = [...deletions.current, { ids, notice, filed }]
        },
        [dismiss, library, notify, undo],
    )

    return useMemo(
        () => ({ remove, putBack: (ids) => void putBack(ids), undo: () => void undo() }),
        [remove, putBack, undo],
    )
}
