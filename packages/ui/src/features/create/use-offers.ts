import { useCallback, useMemo } from 'react'

import { useKeys } from '../keys/keys-context'
import { bestOffer, isImageModel, type Model, type Offer } from './catalog'
import { estimateCost } from './pricing'
import { comparedSettings } from './run-inputs'
import { reconcileToModel } from './settings/reconcile'
import type { ModeSettings } from './settings/schema'
import type { ComposerSettingsApi } from './settings/use-composer-settings'

/** An offer, and what one send of the current prompt costs on it. */
export interface PricedOffer {
    readonly offer: Offer
    /** Null when the maker does not say beforehand. */
    readonly cost: number | null
}

/** Everyone one send goes to, the selected model first. */
export type PricedOffers = readonly [PricedOffer, ...PricedOffer[]]

/** What one picture or clip costs on a model, set up as close to the current choices as it gets. */
function usePriceOf(settings: ModeSettings, pictures: number) {
    return useCallback(
        ({ model }: Offer): number | null => {
            const asked = isImageModel(model)
                ? comparedSettings(settings, model)
                : reconcileToModel(settings, model)

            return estimateCost(model, asked, pictures)
        },
        [pictures, settings],
    )
}

/** The next send, priced. `pictures` is how many go along with the prompt. */
export function useOffers(
    { model, offer, settings }: ComposerSettingsApi,
    others: readonly Model[],
    pictures: number,
) {
    const { connectedProviders } = useKeys()
    const priceOf = usePriceOf(settings, pictures)

    const offers = useMemo((): PricedOffers => {
        const compared = others.map((other) => {
            const theirs = bestOffer(other, connectedProviders)

            return { offer: theirs, cost: priceOf(theirs) }
        })
        const cost = compared.length > 0 ? priceOf(offer) : estimateCost(model, settings, pictures)

        return [{ offer, cost }, ...compared]
    }, [connectedProviders, model, offer, others, pictures, priceOf, settings])

    return { offers, priceOf }
}
