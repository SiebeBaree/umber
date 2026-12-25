import { z } from 'zod'

import { usePersistedState } from '../../lib/persisted-state'
import { BRIEF_MS, useNotifications } from '../notifications/notifications-context'
import { useGallery } from './gallery-context'
import { folderNames } from './search-query'
import { useGalleryWrites } from './use-gallery-writes'

/** The folders someone made, which is how one with nothing in it yet can exist. */
export const FOLDERS_KEY = 'umber.folders.v1'

const foldersSchema = z.array(z.string()).readonly()
const NONE: z.infer<typeof foldersSchema> = []

/** What the other tabs of the gallery are called. */
export const TAB_NAMES = { all: 'All', favourites: 'Favourites', deleted: 'Deleted' } as const

interface Folders {
    /** In alphabetical order. */
    readonly names: readonly string[]
    /** Whether the gallery has a tab of its own by this name. */
    readonly isTaken: (name: string) => boolean
    /** Makes a folder and returns its name. "launch" is the "Launch" that is already there. */
    readonly make: (name: string) => string
    /** Lets go of an empty one. */
    readonly forget: (name: string) => void
}

/** A folder is nothing more than a name on a creation, or a name on the list above. */
export function useFolders(): Folders {
    const { kept } = useGallery()
    const [made, setMade] = usePersistedState(FOLDERS_KEY, foldersSchema, NONE)
    const names = [...new Set([...folderNames(kept), ...made])].toSorted((a, b) =>
        a.localeCompare(b),
    )

    return {
        names,
        isTaken: (name) =>
            Object.values(TAB_NAMES).some((each) => each.toLowerCase() === name.toLowerCase()),
        make: (name) => {
            const known = names.find((each) => each.toLowerCase() === name.toLowerCase())

            if (known !== undefined) {
                return known
            }

            setMade((current) => [...current, name])

            return name
        },
        forget: (name) => setMade((current) => current.filter((each) => each !== name)),
    }
}

/** Puts creations in a folder, or takes them out of theirs. */
export function useFiling() {
    const { patch } = useGalleryWrites()
    const { notify } = useNotifications()

    return async (ids: readonly string[], folder: string | undefined) => {
        if (await patch(ids, { folder })) {
            notify({
                title: folder === undefined ? 'Taken out of the folder' : `Put in ${folder}`,
                lifetime: BRIEF_MS,
            })
        }
    }
}
