import { clearPersistedState } from '../../lib/persisted-state'
import { useCreate } from '../create/create-context'
import { COMPOSER_SETTINGS_KEY } from '../create/settings/schema'
import { clearCreations } from '../gallery/creations-db'
import { FOLDERS_KEY } from '../gallery/folders'
import { useGallery } from '../gallery/gallery-context'
import { useGalleryView } from '../gallery/gallery-view'
import { useGeneration } from '../generate/generation-context'
import { useHost } from '../host/host-context'
import { useKeys } from '../keys/keys-context'
import { STILL_IN_FOLDER } from '../library/save-to-library'
import { useMcp } from '../mcp/mcp-context'
import { useGo } from '../navigation/where'
import { useNotifications, type Notice } from '../notifications/notifications-context'
import { useProfile } from '../profile/use-profile'

/**
 * What the templates of earlier versions kept: photos of the person, and their
 * choices. Nothing shows them now, but they are still theirs to erase.
 */
const TEMPLATES_DB = 'umber-templates'
const TEMPLATES_KEY = 'umber.templates.v1'

/** Fails as well when another window still has it open, because then the photos are still there. */
function deleteTemplates(): Promise<void> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.deleteDatabase(TEMPLATES_DB)
        const fail = () => reject(new Error('The photos of the old templates are still there'))

        request.addEventListener('success', () => resolve())
        request.addEventListener('error', fail)
        request.addEventListener('blocked', fail)
    })
}

const AGENT_BUSY: Notice = {
    title: 'Nothing is erased yet',
    body: 'An agent is still making something. Try again when it is done.',
}

/** Something stood in the way that whoever pressed can do something about. */
export class EraseError extends Error {
    constructor(readonly notice: Notice) {
        super(notice.title)
    }
}

/**
 * One at a time: the vault rewrites its whole file per removal, so two in flight
 * together would each write back a copy without the other's change, and a key
 * would survive the erase.
 */
async function removeKeys({ connections, remove }: ReturnType<typeof useKeys>) {
    for (const { providerId } of connections) {
        // oxlint-disable-next-line no-await-in-loop
        await remove(providerId)
    }
}

/**
 * Everything Umber keeps on this device, erased in one go: the gallery and its
 * folders, the keys, the composer's remembered choices and the name. Nothing is
 * sent anywhere and nothing is kept elsewhere, so this really is the whole of it.
 * The copies in the folder go to the system trash, like any file someone deletes,
 * and the choice of folder is forgotten. It ends on New, where a new install
 * starts.
 *
 * Agent requests and running jobs stop before storage is cleared: a run still
 * rendering saves only while it is known, so neither can refill the gallery.
 * After that, what cannot fail goes first. Every step can be repeated, so another
 * try finishes what was left.
 */
export function useEraseEverything(): () => Promise<void> {
    const mcp = useMcp()
    const { library } = useHost()
    const keys = useKeys()
    const generation = useGeneration()
    const profile = useProfile()
    const { openTab, setSearch } = useGalleryView()
    const { forgetDeletions } = useGallery()
    const { forget } = useCreate()
    const go = useGo()
    const { dismiss, notifications } = useNotifications()

    return async () => {
        if (!(await mcp.reset())) {
            throw new EraseError(AGENT_BUSY)
        }

        generation.clear()
        profile.clear()

        for (const key of [COMPOSER_SETTINGS_KEY, FOLDERS_KEY, TEMPLATES_KEY]) {
            clearPersistedState(key)
        }

        // A notice can still offer to undo something that is gone now.
        for (const { id } of notifications) {
            dismiss(id)
        }

        forgetDeletions()
        openTab('all')
        setSearch('')
        forget()
        await clearCreations()
        await deleteTemplates()
        await removeKeys(keys)

        // After what Umber keeps itself: not every drive has a trash, and one
        // that refuses must not keep the rest from being erased.
        await library?.trashAll().catch(() => {
            throw new EraseError(STILL_IN_FOLDER)
        })
        go.to({ page: 'new' })
    }
}
