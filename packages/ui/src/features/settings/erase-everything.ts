/* eslint-disable import/max-dependencies -- Erasing everything has to know every place that keeps something. */
import { useNavigate } from '@tanstack/react-router'
import { useCallback } from 'react'

import { clearPersistedState } from '../../lib/persisted-state'
import { COMPOSER_SETTINGS_KEY } from '../create/settings/schema'
import { clearCreations } from '../gallery/creations-db'
import { useGallery } from '../gallery/gallery-context'
import { useGeneration } from '../generate/generation-context'
import { useHost } from '../host/host-context'
import { useKeys } from '../keys/keys-context'
import { useLaunchKit } from '../launch-kit/kit-context'
import { useMcp } from '../mcp/mcp-context'
import { useNotifications } from '../notifications/notifications-context'
import { useProfile } from '../profile/profile-context'
import { useTemplates } from '../templates/templates-context'

/** Takes down what is about things that are gone: the gallery's search, and notices with an Undo. */
function useClearScreen(): () => void {
    const { setSearch } = useGallery()
    const { dismiss, notifications } = useNotifications()

    return useCallback(() => {
        setSearch(null)

        for (const { id } of notifications) {
            dismiss(id)
        }
    }, [dismiss, notifications, setSearch])
}

/** Everything is erased but copies in the folder that would not go to the system trash. */
export class CopiesLeftError extends Error {}

/**
 * Everything Umber keeps on this device, erased in one go: the gallery, the
 * keys, the composer's remembered choices, the photos and choices Templates
 * keeps, the launch kit and the name. Nothing is sent anywhere and nothing is
 * kept elsewhere, so this really is the whole of it. The copies in the folder
 * go to the system trash, like any file someone deletes, and the choice of
 * folder is forgotten. It ends on Create, where a new install starts.
 *
 * Stop agent requests and clear the stage before clearing storage: a run still
 * rendering saves only while it is on the stage, so neither an agent request nor
 * a render already in flight can refill the gallery. After that, what cannot fail
 * goes first. Every step can be repeated, so another try finishes what was left.
 */
export function useEraseEverything(): () => Promise<void> {
    const mcp = useMcp()
    const { library } = useHost()
    const keys = useKeys()
    const generation = useGeneration()
    const launchKit = useLaunchKit()
    const profile = useProfile()
    const templates = useTemplates()
    const clearScreen = useClearScreen()
    const navigate = useNavigate()

    return useCallback(async () => {
        await mcp.reset()
        generation.clear()
        launchKit.reset()
        profile.clear()
        clearPersistedState(COMPOSER_SETTINGS_KEY)
        clearScreen()
        await clearCreations()
        await templates.erase()

        // One provider at a time: the vault rewrites its whole file per
        // removal, so two in flight together would each write back a copy
        // without the other's change, and a key would survive the erase.
        await keys.connections.reduce(
            (queue, connection) => queue.then(() => keys.remove(connection.providerId)),
            Promise.resolve(),
        )

        // After what Umber keeps itself: not every drive has a trash, and one
        // that refuses must not keep the rest from being erased.
        await library?.trashAll().catch(() => {
            throw new CopiesLeftError()
        })
        await navigate({ to: '/' })
    }, [clearScreen, keys, generation, launchKit, library, profile, mcp, navigate, templates])
}
