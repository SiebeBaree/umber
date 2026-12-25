import { useCallback, useRef } from 'react'
import { z } from 'zod'

import { usePersistedState } from '../../../lib/persisted-state'
import { MAX_SET_SIZE, PLATFORMS, RECIPES } from './platforms'

/** What the profile template remembers between launches. */
const prefsSchema = z.object({
    platform: z.enum(PLATFORMS),
    count: z.number().int().min(1).max(MAX_SET_SIZE),
    /** Scene ids from recent renders, oldest first, so the next set avoids them. */
    recent: z.array(z.string()),
    /** The user said the photos are theirs to use and everyone in them is an adult. */
    allowed: z.boolean().default(false),
})

export type ProfilePrefs = z.output<typeof prefsSchema>

export const PROFILE_PREFS_KEY = 'umber.templates.v1'

// LinkedIn first: the smallest set, so the cheapest first try.
export const DEFAULT_PREFS: ProfilePrefs = {
    platform: 'linkedin',
    count: RECIPES.linkedin.defaultCount,
    recent: [],
    allowed: false,
}

/** Enough to keep a few sets of every platform fresh. */
const RECENT_KEPT = 60

export function withRecent(prefs: ProfilePrefs, sceneId: string): ProfilePrefs {
    return {
        ...prefs,
        recent: [...prefs.recent.filter((id) => id !== sceneId), sceneId].slice(-RECENT_KEPT),
    }
}

/** The remembered choices, readable from async callbacks without going stale. */
export function useProfilePrefs() {
    const [prefs, storePrefs] = usePersistedState(PROFILE_PREFS_KEY, prefsSchema, DEFAULT_PREFS)
    const prefsRef = useRef(prefs)

    const updatePrefs = useCallback(
        (change: (current: ProfilePrefs) => ProfilePrefs) => {
            prefsRef.current = change(prefsRef.current)
            storePrefs(() => prefsRef.current)
        },
        [storePrefs],
    )

    return { prefs, prefsRef, updatePrefs }
}
