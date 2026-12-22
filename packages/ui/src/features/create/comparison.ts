import { useCallback, useMemo, useState } from 'react'

import { findModel, isImageModel, type GenerationMode, type Model } from './catalog'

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
    readonly toggle: (modelId: string) => void
    readonly clear: () => void
}

/**
 * The models a prompt goes to together with the selected one. Images only: a
 * clip costs too much to order four of. `selected` stays the model the settings
 * belong to, so taking that one out hands its place to the next.
 */
export function useComparison(
    mode: GenerationMode,
    selected: string,
    select: (modelId: string) => void,
    fits: (model: Model) => boolean,
): Comparison {
    const [ids, setIds] = useState<readonly string[]>([])

    const others = useMemo(
        () =>
            mode === 'video'
                ? []
                : ids.flatMap((id) => {
                      const model = id === selected ? undefined : findModel('image', id)

                      return model !== undefined && isImageModel(model) && fits(model)
                          ? [model]
                          : []
                  }),
        [fits, ids, mode, selected],
    )

    const toggle = useCallback(
        (modelId: string) => {
            const [first, ...rest] = toggled([selected, ...others.map(({ id }) => id)], modelId)

            setIds(rest)

            if (first !== undefined && first !== selected) {
                select(first)
            }
        },
        [others, select, selected],
    )

    const clear = useCallback(() => {
        setIds([])
    }, [])

    return { others, toggle, clear }
}
