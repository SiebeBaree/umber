import { useRef } from 'react'

import { pictureCount, wordFor } from '../../lib/picture-count'
import { track } from '../analytics/track'
import { useHost } from '../host/host-context'
import { copyToLibrary, NOT_IN_FOLDER, STILL_IN_FOLDER } from '../library/save-to-library'
import { PASSING_MS, undoWith, useNotifications } from '../notifications/notifications-context'
import { aboutPictures } from './about-pictures'
import type { Creations } from './use-creations'
import { useGalleryWrites } from './use-gallery-writes'

interface Deletion {
    readonly ids: readonly string[]
    readonly notice: string
    /** Settles once the files are out of the folder, so an undo never writes them back first. */
    readonly filed: Promise<unknown>
    readonly onUndone: (() => void) | undefined
}

export interface Trash {
    /** Deletes at once and offers to undo it. `onUndone` is for whoever wants to show it again. */
    readonly remove: (ids: readonly string[], onUndone?: () => void) => void
    readonly putBack: (ids: readonly string[]) => void
    /** Takes back the latest deletion of this session, then the one before it. */
    readonly undo: () => void
    /** The one that cannot be undone. Resolves with whether they are gone. */
    readonly deleteForGood: (ids: readonly string[]) => Promise<boolean>
    /** Leaves nothing to undo, for when everything is erased. */
    readonly forgetDeletions: () => void
}

/** Puts creations back in the gallery, and their files back in the folder. */
function usePutBack() {
    const { library } = useHost()
    const { notify } = useNotifications()
    const { patch } = useGalleryWrites()

    return async (ids: readonly string[]) => {
        const isStored = await patch(ids, { deletedAt: undefined })

        if (isStored && library !== undefined) {
            await copyToLibrary(library, ids).catch(() => notify(NOT_IN_FOLDER))
        }
    }
}

/** Takes creations out of the gallery, and their files out of the folder. */
function useMoveToTrash() {
    const { library } = useHost()
    const { patch } = useGalleryWrites()

    return async (ids: readonly string[]) => {
        const isStored = await patch(ids, { deletedAt: Date.now() })

        if (isStored) {
            // A file that cannot be moved stays where it is.
            await library?.trash(ids).catch(() => null)
        }

        return isStored
    }
}

/** What an undo brings back, one deletion at a time, the latest first. */
function useDeletions(putBack: (ids: readonly string[]) => Promise<void>) {
    const { dismiss } = useNotifications()
    const deletions = useRef<readonly Deletion[]>([])

    /** Takes these out of it. A deletion with nothing left has no notice either. */
    const forget = (ids: readonly string[]) => {
        const left = deletions.current.map((deletion) => ({
            ...deletion,
            ids: deletion.ids.filter((id) => !ids.includes(id)),
        }))

        for (const { notice } of left.filter((deletion) => deletion.ids.length === 0)) {
            dismiss(notice)
        }

        deletions.current = left.filter((deletion) => deletion.ids.length > 0)
    }

    return {
        add: (deletion: Deletion) => {
            const before = deletions.current.at(-1)

            // One notice at a time. The ones before it are up to ⌘Z.
            if (before !== undefined) {
                dismiss(before.notice)
            }

            deletions.current = [...deletions.current, deletion]
        },
        forget,
        forgetAll: () => {
            deletions.current = []
        },
        undo: async () => {
            const latest = deletions.current.at(-1)

            if (latest !== undefined) {
                forget(latest.ids)
                await latest.filed
                await putBack(latest.ids)
                latest.onUndone?.()
            }
        },
    }
}

/**
 * Deleting without a question in front of it, because every deletion can be
 * taken back: from its notice at first, and from the trash for thirty days.
 */
export function useTrash({ kept }: Creations): Trash {
    const { library } = useHost()
    const { notify } = useNotifications()
    const { deleteForGood } = useGalleryWrites()
    const moveToTrash = useMoveToTrash()
    const putBack = usePutBack()
    const { add, forget, forgetAll, undo } = useDeletions(putBack)

    const remove = (ids: readonly string[], onUndone?: () => void) => {
        const going = kept.filter(({ id }) => ids.includes(id))
        const notice = notify({
            title:
                ids.length === 1
                    ? 'Deleted'
                    : `${pictureCount(ids.length, wordFor(going))} deleted`,
            action: undoWith(() => void undo()),
            lifetime: PASSING_MS,
        })
        const file = async () => {
            if (!(await moveToTrash(ids))) {
                // They are all still there, so there is nothing to undo.
                forget(ids)
            }
        }

        add({ ids, notice, filed: file(), onUndone })
        track({ event: 'picture_deleted', ...aboutPictures(going) })
    }

    return {
        remove,
        putBack: (ids) => {
            forget(ids)
            void putBack(ids)
        },
        undo: () => void undo(),
        deleteForGood: async (ids) => {
            const isGone = await deleteForGood(ids)

            if (isGone) {
                forget(ids)
                // Most files went when they were deleted. This is for one that would not go then.
                void library?.trash(ids).catch(() => notify(STILL_IN_FOLDER))
            }

            return isGone
        },
        forgetDeletions: forgetAll,
    }
}
