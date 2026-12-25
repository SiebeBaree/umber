import { useKeys } from '../keys/keys-context'
import { findModel, type Model } from './catalog'
import { modelFor } from './settings/reconcile'
import type { ComposerSettingsApi } from './settings/use-composer-settings'
import type { Draft } from './use-drafts'

/** As many as fit next to each other and still are worth looking at. */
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
    readonly canJoin: (model: Model) => boolean
    readonly toggle: (modelId: string) => void
    readonly clear: () => void
}

/**
 * The models a prompt goes to together with the selected one. Images only: a
 * clip costs too much to order four of. The selected one stays the model the
 * settings belong to, so taking that one out hands its place to the next one the
 * keys run. While there is none it stays, because the settings would go to a
 * model nobody chose.
 */
export function useComparison(
    { change, compared, mode }: Draft,
    { model: { id: selected }, update }: ComposerSettingsApi,
    canJoin: (model: Model) => boolean,
): Comparison {
    const { connectedProviders } = useKeys()
    const added =
        mode === 'video'
            ? []
            : compared.flatMap((id) => (id === selected ? [] : (findModel('image', id) ?? [])))
    const others = added.filter((model) => canJoin(model))
    const leftOut = added.filter((model) => !canJoin(model))

    const toggle = (modelId: string) => {
        const next = toggled([selected, ...others.map(({ id }) => id)], modelId)
        const runs = (id: string) => modelFor(mode, id, connectedProviders, canJoin).id === id
        const first = next.includes(selected) ? selected : (next.find((id) => runs(id)) ?? selected)

        // Whoever sits this one out keeps its place, unless someone gave it away.
        const beside = [...next.filter((id) => id !== first), ...leftOut.map(({ id }) => id)]

        change({ compared: beside.slice(0, MOST_COMPARED - 1) })

        if (first !== selected) {
            update({ modelId: first })
        }
    }

    return {
        others,
        leftOut,
        canJoin,
        toggle,
        clear: () => change({ compared: [] }),
    }
}
