import { z } from 'zod'

import { clearPersistedState, usePersistedState } from '../../lib/persisted-state'

/** Bumped alongside a breaking change to the shape below, to drop stale entries. */
export const PROFILE_KEY = 'umber.profile.v1'

const profileSchema = z.object({ name: z.string().min(1) }).nullable()

interface Profile {
    /** Null for anyone who never gave one. */
    readonly name: string | null
    readonly setName: (name: string) => void
    /** Forgets the name, on screen and on disk. */
    readonly clear: () => void
}

/**
 * Who is using the app, as far as Umber cares to know: a first name, given in
 * Settings by whoever wants the New page to greet them by it.
 */
export function useProfile(): Profile {
    const [profile, setProfile] = usePersistedState(PROFILE_KEY, profileSchema, null)

    return {
        name: profile?.name ?? null,
        setName: (name) => setProfile(() => ({ name })),
        clear: () => clearPersistedState(PROFILE_KEY),
    }
}
