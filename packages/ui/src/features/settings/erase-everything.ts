import { useCallback } from 'react'

import { clearPersistedState } from '../../lib/persisted-state'
import { COMPOSER_SETTINGS_KEY } from '../create/settings/schema'
import { clearCreations, listCreations } from '../gallery/creations-db'
import { useGeneration } from '../generate/generation-context'
import { useHost } from '../host/host-context'
import { useKeys } from '../keys/keys-context'
import { useMcp } from '../mcp/mcp-context'
import { useProfile } from '../profile/profile-context'
import { useTemplates } from '../templates/templates-context'

/**
 * Everything Umber keeps on this device, erased in one go: the gallery, the
 * provider keys, the composer's remembered choices, the photos and choices
 * Templates keeps, and the name from onboarding. Nothing is sent anywhere and
 * nothing is kept elsewhere, so this really is the whole of it. The copies in
 * the folder go to the system trash, like any file someone deletes.
 *
 * Stop agent requests and clear the stage before clearing storage: a run still
 * rendering saves only while it is on the stage, so neither an agent request nor
 * a render already in flight can refill the gallery. The profile goes last:
 * its absence is what drops the app back into onboarding, so by the time the
 * flow appears the erase is already complete.
 */
export function useEraseEverything(): () => Promise<void> {
    const mcp = useMcp()
    const { library } = useHost()
    const keys = useKeys()
    const generation = useGeneration()
    const profile = useProfile()
    const templates = useTemplates()

    return useCallback(async () => {
        await mcp.reset()
        generation.clear()
        const creations = await listCreations()
        await clearCreations()
        await templates.erase()

        // One provider at a time: the vault rewrites its whole file per
        // removal, so two in flight together would each write back a copy
        // without the other's change, and a key would survive the erase.
        await keys.connections.reduce(
            (queue, connection) => queue.then(() => keys.remove(connection.providerId)),
            Promise.resolve(),
        )

        clearPersistedState(COMPOSER_SETTINGS_KEY)
        // After what Umber keeps itself: not every drive has a trash, and one
        // that refuses must not keep the rest from being erased.
        await library?.trash(creations.map(({ id }) => id))
        profile.clear()
    }, [keys, generation, library, profile, mcp, templates])
}
