import { useEffect, useEffectEvent } from 'react'

import { PASSING_MS, useNotifications } from '../notifications/notifications-context'
import { assetCapabilitiesOf, type Model, type Offer } from './catalog'
import { useComparison, type Comparison } from './comparison'
import type { ModeSettings } from './settings/schema'
import { useComposerSettings, type ComposerSettingsApi } from './settings/use-composer-settings'
import { limitOf, takesPicture, type ComposerSource } from './source'
import { useComposerAssets, type ComposerAssets } from './use-composer-assets'
import type { Draft } from './use-drafts'
import { useOffers, type PricedOffers } from './use-offers'

/** A draft with everything that follows from it: who makes it, how and for how much. Sending it is `useSend`. */
export interface Composer {
    readonly draft: Draft
    readonly choices: ComposerSettingsApi
    readonly assets: ComposerAssets
    readonly comparison: Comparison
    readonly source: ComposerSource | undefined
    /** Everyone the next send goes to, the selected model first. */
    readonly offers: PricedOffers
    /** What one picture or clip costs with some other offer. */
    readonly priceOf: (offer: Offer) => number | null
    /**
     * Whether a model can work with pictures at all, when some go along. Choosing
     * one that takes fewer lets go of the rest and says so. A comparison is stricter.
     */
    readonly takesAttached: (model: Model) => boolean
}

/** Says which models of a comparison have to sit this one out. */
function useLeftOutNotice(leftOut: readonly Model[]) {
    const { notify } = useNotifications()
    const reasons = leftOut.map((model) => `${limitOf(model)}.`).join(' ')
    const say = useEffectEvent(() =>
        notify({ title: 'Not compared', body: reasons, lifetime: PASSING_MS }),
    )

    useEffect(() => {
        if (reasons !== '') {
            say()
        }
    }, [reasons])
}

/** Without a picture there is no shape to take from it. The choice is back with the next one. */
function withoutPicture({ model, settings }: ComposerSettingsApi): ModeSettings {
    const [usual] = model.aspectRatios

    return settings.aspectRatio === 'first-image' ? { ...settings, aspectRatio: usual } : settings
}

export function useComposer(draft: Draft, source?: ComposerSource): Composer {
    const hasSource = source !== undefined
    const chosen = useComposerSettings(draft, hasSource)
    const assets = useComposerAssets(draft, chosen.model, hasSource)
    const count = draft.pictures.length + (hasSource ? 1 : 0)
    const choices = count > 0 ? chosen : { ...chosen, settings: withoutPicture(chosen) }

    // A model that is compared only takes part while it can take every picture:
    // without one it would be asked, and paid, for something else than the others.
    const comparison = useComparison(draft, choices, (model) => {
        return count <= assetCapabilitiesOf(model).maxReferences
    })
    useLeftOutNotice(comparison.leftOut)

    const { offers, priceOf } = useOffers(choices, comparison.others, {
        count,
        first: source?.ratio ?? draft.pictures[0]?.file,
    })

    return {
        draft,
        choices,
        assets,
        comparison,
        source,
        offers,
        priceOf,
        takesAttached: (model) => count === 0 || takesPicture(model),
    }
}
