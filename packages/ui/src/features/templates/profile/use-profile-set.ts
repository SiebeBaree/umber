import { useCallback, useMemo } from 'react'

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

/** Starting a set, and reshaping it by platform or size. */
function usePlanning(
    { change, commit, setRef }: State,
    { prefsRef, updatePrefs }: Prefs,
    drop: () => void,
) {
    const replan = useCallback(
        (platform: Platform, count: number) => {
            drop()
            commit(planned(platform, count, prefsRef.current.recent))
        },
        [commit, drop, prefsRef],
    )

    const plan = useCallback(() => {
        replan(prefsRef.current.platform, prefsRef.current.count)
    }, [prefsRef, replan])

    const choosePlatform = useCallback(
        (platform: Platform) => {
            const count = RECIPES[platform].defaultCount

            updatePrefs((current) => ({ ...current, platform, count }))

            if (setRef.current !== null) {
                replan(platform, count)
            }
        },
        [replan, setRef, updatePrefs],
    )

    const resize = useCallback(
        (count: number) => {
            updatePrefs((current) => ({ ...current, count }))
            change((current) => resized(current, count, prefsRef.current.recent))
        },
        [change, prefsRef, updatePrefs],
    )

    return useMemo(() => ({ plan, choosePlatform, resize }), [plan, choosePlatform, resize])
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
    const { setRef } = state
    const { remove: drop } = editing

    const remove = useCallback(
        (id: string) => {
            drop(id)
            updatePrefs((current) => ({
                ...current,
                count: setRef.current?.shots.length ?? current.count,
            }))
        },
        [drop, setRef, updatePrefs],
    )

    return useMemo(() => ({ ...editing, remove, swap }), [editing, remove, swap])
}

export function useProfileSet(photos: readonly PickedPhoto[]): ProfileSetApi {
    const prefs = useProfilePrefs()
    const state = useSetState<ProfileSet>()
    const { updatePrefs } = prefs
    const { commit, set } = state

    const { drop, enqueue } = useProfileRenders(photos, state, updatePrefs)
    const planning = usePlanning(state, prefs, drop)
    const { shuffle, swap } = useSceneChanges(state, prefs)
    const actions = useProfileActions(state, prefs, enqueue, swap)

    const allow = useCallback(
        (allowed: boolean) => {
            updatePrefs((current) => ({ ...current, allowed }))
        },
        [updatePrefs],
    )

    const reset = useCallback(() => {
        drop()
        commit(null)
        updatePrefs(() => DEFAULT_PREFS)
    }, [commit, drop, updatePrefs])

    const { allowed, count, platform } = prefs.prefs

    return useMemo(
        () => ({
            platform: set?.platform ?? platform,
            count: set?.shots.length ?? count,
            set,
            busy: isBusy(set),
            allowed,
            allow,
            actions,
            make: enqueue,
            shuffle,
            reset,
            ...planning,
        }),
        [actions, allow, allowed, count, enqueue, planning, platform, reset, set, shuffle],
    )
}
