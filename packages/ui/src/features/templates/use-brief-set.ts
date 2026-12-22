import { useCallback, useMemo } from 'react'

import type { BriefSet } from './brief-set'
import { isBusy } from './template-set'
import { useBrief, type Brief } from './use-brief'
import { useRenderQueue, type RenderPlan } from './use-render-queue'
import { useSetState } from './use-set-state'
import { useShotEditing } from './use-shot-editing'

/** What a template brings to a set made from a brief. A module constant. */
export interface BriefTemplate<Set extends BriefSet> extends RenderPlan<Set> {
    /** Most pictures the brief takes. */
    readonly maxPhotos: number
    /** The set a brief starts with. All of its shots render at once. */
    readonly plan: (brief: Brief) => Set
}

/** The brief, the set made from it and everything that can be done to either. */
export function useBriefSet<Set extends BriefSet>(template: BriefTemplate<Set>) {
    const brief = useBrief(template.maxPhotos)
    const state = useSetState<Set>()
    const { drop, enqueue } = useRenderQueue(state, template)
    const actions = useShotEditing(state, enqueue)
    const { change, commit, set } = state
    const { clear, photos, text } = brief

    const start = useCallback(() => {
        const next = template.plan({ photos, text: text.trim() })

        drop()
        commit(next)
        enqueue(next.shots.map((shot) => shot.id))
    }, [commit, drop, enqueue, photos, template, text])

    const reset = useCallback(() => {
        drop()
        commit(null)
        clear()
    }, [clear, commit, drop])

    return useMemo(
        () => ({ brief, set, busy: isBusy(set), actions, start, make: enqueue, change, reset }),
        [actions, brief, change, enqueue, reset, set, start],
    )
}
