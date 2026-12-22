import { useCallback, useMemo, useState } from 'react'

import { useKeys } from '../keys/keys-context'
import { findModel, type GenerationMode, type Model } from './catalog'
import { modelFor } from './settings/reconcile'

/** One row on the stage holds four pictures. */
export const MOST_COMPARED = 4

/** Adds a model to the ones a prompt goes to, or takes it out. The last one always stays. */
export function toggled(ids: readonly string[], id: string): readonly string[] {
    if (ids.includes(id)) {
        return ids.length === 1 ? ids : ids.filter((other) => other !== id)
    }

    return ids.length < MOST_COMPARED ? [...ids, id] : ids
}

export interface Comparison {
    /** The models beside the selected one, in the order they were added. */
    readonly others: readonly Model[]
    /** Added too, but they cannot take all the pictures. They are back once they can. */
    readonly leftOut: readonly Model[]
    /** Whether a model can take part with the pictures that go along now. */
    readonly fits: (model: Model) => boolean
    readonly toggle: (modelId: string) => void
    readonly clear: () => void
}

/**
 * The models a prompt goes to together with the selected one. Images only: a
 * clip costs too much to order four of. `selected` stays the model the settings
 * belong to, so taking that one out hands its place to the next one the keys
 * run. While there is none it stays, because the settings would go to a model
 * nobody chose.
 */
export function useComparison(
    mode: GenerationMode,
    selected: string,
    select: (modelId: string) => void,
    fits: (model: Model) => boolean,
): Comparison {
    const { connectedProviders } = useKeys()
    const [ids, setIds] = useState<readonly string[]>([])

    const { leftOut, others } = useMemo(() => {
        const added =
            mode === 'video'
                ? []
                : ids.flatMap((id) => (id === selected ? [] : (findModel('image', id) ?? [])))

        return {
            others: added.filter((model) => fits(model)),
            leftOut: added.filter((model) => !fits(model)),
        }
    }, [fits, ids, mode, selected])

    const toggle = useCallback(
        (modelId: string) => {
            const next = toggled([selected, ...others.map(({ id }) => id)], modelId)
            const first = next.includes(selected)
                ? selected
                : (next.find((id) => modelFor(mode, id, connectedProviders, fits).id === id) ??
                  selected)

            setIds(next.filter((id) => id !== first))

            if (first !== selected) {
                select(first)
            }
        },
        [connectedProviders, fits, mode, others, select, selected],
    )

    const clear = useCallback(() => {
        setIds([])
    }, [])

    return { others, leftOut, fits, toggle, clear }
}
