import { useLatest } from '../../lib/use-latest'
import { MOST_COMPARED } from '../create/comparison'
import type { ListedModel } from '../create/model-list'
import type { Composer } from '../create/use-composer'
import { useAskForModel } from '../keys/key-ask-context'
import { PASSING_MS, useNotifications } from '../notifications/notifications-context'

export interface ModelChoice {
    /** Goes on with this model alone. */
    readonly choose: (listed: ListedModel) => void
    /** Sends to this model too, or no longer. */
    readonly toggle: (listed: ListedModel) => void
}

/** Choosing models. One that none of the keys runs asks for a key first. */
export function useModelChoice({ choices, comparison, draft, offers }: Composer): ModelChoice {
    const askForModel = useAskForModel()
    const { notify } = useNotifications()
    const chosen = new Set(offers.map(({ offer }) => offer.model.id))

    const choose = useLatest((id: string) => {
        // Only pictures are compared, and a model for a video leaves those as they are.
        if (draft.mode === 'image') {
            comparison.clear()
        }

        choices.update({ modelId: id })
    })
    const toggle = useLatest((id: string) => {
        if (offers.length === MOST_COMPARED && !chosen.has(id)) {
            notify({ title: `${MOST_COMPARED} models at most`, lifetime: PASSING_MS })
        } else {
            comparison.toggle(id)
        }
    })

    const unlocked =
        (act: (id: string) => void) =>
        ({ isLocked, model }: ListedModel) => {
            if (isLocked && !chosen.has(model.id)) {
                askForModel(model, () => act(model.id))
            } else {
                act(model.id)
            }
        }

    return { choose: unlocked(choose), toggle: unlocked(toggle) }
}
