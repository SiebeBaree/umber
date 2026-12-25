import { useCallback, useMemo, useState } from 'react'

import { isBusy } from '../template-set'
import type { PickedPhoto } from '../use-photo-list'
import { useSetState, type SetState } from '../use-set-state'
import { useShotEditing, type ShotEditing } from '../use-shot-editing'
import { RECIPES, type Platform } from './platforms'
import { DEFAULT_PREFS, useProfilePrefs } from './profile-prefs'
import { planned, resized, shuffled, swapped, type ProfileSet } from './profile-set'
import { useProfileRenders } from './use-profile-renders'

/**
 * A profile set from planning to photos: which scenes it holds, the edits made
 * to them, and the renders that turn them into photos.
 */
export interface ProfileSetApi {
    readonly platform: Platform
    readonly count: number
    readonly set: ProfileSet | null
    readonly busy: boolean
    readonly plan: () => void
    /** Counts the plans asked for, so the page can tell a new one from a set it comes back to. */
    readonly plans: number
    readonly choosePlatform: (platform: Platform) => void
    readonly resize: (count: number) => void
    readonly shuffle: () => void
    /** What can be done to one shot. */
    readonly actions: ShotEditing & { readonly swap: (id: string) => void }
    readonly make: (ids: readonly string[]) => void
    /** Whether the user said the photos may be used. Asked once. */
    readonly allowed: boolean
    readonly allow: (allowed: boolean) => void
    readonly reset: () => void
}

type Prefs = ReturnType<typeof useProfilePrefs>
type State = SetState<ProfileSet>
type Sets = Readonly<Record<Platform, State>>

/** A set per platform, so a look at another one never costs the edits and photos of this one. */
function useSets(): Sets {
    const linkedin = useSetState<ProfileSet>()
    const instagram = useSetState<ProfileSet>()
    const tinder = useSetState<ProfileSet>()

    return useMemo(() => ({ linkedin, instagram, tinder }), [linkedin, instagram, tinder])
}

/** Starting a set, and choosing whose it is. */
function usePlanning(sets: Sets, { prefsRef, updatePrefs }: Prefs) {
    const [plans, setPlans] = useState(0)

    const start = useCallback(
        (count: number) => {
            const { platform, recent } = prefsRef.current

            sets[platform].commit(planned(platform, count, recent))
        },
        [prefsRef, sets],
    )

    const plan = useCallback(() => {
        const { count, platform } = prefsRef.current

        // As many as the bar says, which is what is left once some were deleted.
        start(sets[platform].set?.shots.length ?? count)
        setPlans((current) => current + 1)
    }, [prefsRef, sets, start])

    const choosePlatform = useCallback(
        (platform: Platform) => {
            const planning = sets[prefsRef.current.platform].set !== null
            const kept = sets[platform].set
            const count = kept?.shots.length ?? RECIPES[platform].defaultCount

            updatePrefs((current) => ({ ...current, platform, count }))

            if (planning && kept === null) {
                start(count)
            }
        },
        [prefsRef, sets, start, updatePrefs],
    )

    return useMemo(() => ({ plan, plans, choosePlatform }), [plan, plans, choosePlatform])
}

/** Making the set on screen bigger or smaller, and the next one with it. */
function useResize(sets: Sets, { prefsRef, updatePrefs }: Prefs) {
    return useCallback(
        (count: number) => {
            const { platform, recent } = prefsRef.current
            const { change, set, setRef } = sets[platform]

            updatePrefs((current) => ({ ...current, count }))

            if (set !== null) {
                // The deleted photos, which are still in the set but not in the count.
                const hidden = (setRef.current?.shots.length ?? 0) - set.shots.length

                change((current) => resized(current, count + hidden, recent))
            }
        },
        [prefsRef, sets, updatePrefs],
    )
}

/** Changing which scenes the set holds, card by card or all at once. */
function useSceneChanges({ change }: State, { prefsRef }: Prefs) {
    const swap = useCallback(
        (id: string) => {
            change((current) => swapped(current, id, prefsRef.current.recent))
        },
        [change, prefsRef],
    )

    const shuffle = useCallback(() => {
        change((current) => shuffled(current, prefsRef.current.recent))
    }, [change, prefsRef])

    return { swap, shuffle }
}

/** The shot buttons. Dropping a card also lowers the remembered count. */
function useProfileActions(
    state: State,
    { updatePrefs }: Prefs,
    enqueue: (ids: readonly string[]) => void,
    swap: (id: string) => void,
) {
    const editing = useShotEditing(state, enqueue)
    const { remove: drop } = editing
    const left = Math.max(1, (state.set?.shots.length ?? 1) - 1)

    const remove = useCallback(
        (id: string) => {
            drop(id)
            updatePrefs((current) => ({ ...current, count: left }))
        },
        [drop, left, updatePrefs],
    )

    return useMemo(() => ({ ...editing, remove, swap }), [editing, remove, swap])
}

export function useProfileSet(photos: readonly PickedPhoto[]): ProfileSetApi {
    const prefs = useProfilePrefs()
    const { updatePrefs } = prefs
    const { allowed, count, platform } = prefs.prefs
    const sets = useSets()
    const state = sets[platform]
    const { set } = state

    const { drop, enqueue } = useProfileRenders(photos, state, updatePrefs)
    const planning = usePlanning(sets, prefs)
    const resize = useResize(sets, prefs)
    const { shuffle, swap } = useSceneChanges(state, prefs)
    const actions = useProfileActions(state, prefs, enqueue, swap)

    const allow = useCallback(
        (answer: boolean) => {
            updatePrefs((current) => ({ ...current, allowed: answer }))
        },
        [updatePrefs],
    )

    const reset = useCallback(() => {
        drop()
        for (const { commit } of Object.values(sets)) {
            commit(null)
        }
        updatePrefs(() => DEFAULT_PREFS)
    }, [drop, sets, updatePrefs])

    return useMemo(
        () => ({
            platform,
            count: set?.shots.length ?? count,
            set,
            busy: isBusy(set),
            allowed,
            allow,
            actions,
            make: enqueue,
            resize,
            shuffle,
            reset,
            ...planning,
        }),
        [actions, allow, allowed, count, enqueue, planning, platform, reset, resize, set, shuffle],
    )
}
