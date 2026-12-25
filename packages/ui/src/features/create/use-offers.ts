import { useEffect, useState } from 'react'

import { useKeys } from '../keys/keys-context'
import { bestOffer, isImageModel, type AspectRatio, type Model, type Offer } from './catalog'
import { imageRatio } from './first-image-ratio'
import { estimateCost } from './pricing'
import { comparedSettings } from './settings/nearest-shape'
import { reconcileToModel } from './settings/reconcile'
import type { ModeSettings } from './settings/schema'
import type { ComposerSettingsApi } from './settings/use-composer-settings'

/** An offer, and what one send of the current prompt costs on it. */
interface PricedOffer {
    readonly offer: Offer
    /** Null when the maker does not say beforehand. */
    readonly cost: number | null
}

/** Everyone one send goes to, the selected model first. */
export type PricedOffers = readonly [PricedOffer, ...PricedOffer[]]

/** The pictures that go along with the prompt. */
interface Pictures {
    readonly count: number
    /** The first one, or its shape where that is known without opening it. */
    readonly first: File | AspectRatio | undefined
}

/**
 * The settings with the first picture's own shape in place of "First image",
 * which is what a run gets too. Some makers charge by the pixel, so without it
 * there is no price. It is missing for the moment it takes to open the picture.
 */
function useShaped(settings: ModeSettings, first: Pictures['first']): ModeSettings {
    const [shape, setShape] = useState<{ readonly of: File; readonly ratio: AspectRatio }>()
    const isOpen = settings.aspectRatio === 'first-image'
    const file = isOpen && first instanceof File ? first : undefined

    useEffect(() => {
        if (file === undefined) {
            return
        }

        let isWanted = true

        // One that cannot be read says so when it is sent.
        imageRatio(file).then(
            (ratio) => isWanted && setShape({ of: file, ratio }),
            () => null,
        )

        return () => {
            isWanted = false
        }
    }, [file])

    if (!isOpen || first === undefined) {
        return settings
    }

    if (first instanceof File) {
        return shape?.of === first ? { ...settings, aspectRatio: shape.ratio } : settings
    }

    return { ...settings, aspectRatio: first }
}

/** The next send, priced. */
export function useOffers(
    { model, offer, settings: chosen }: ComposerSettingsApi,
    others: readonly Model[],
    { count, first }: Pictures,
) {
    const { connectedProviders } = useKeys()
    const settings = useShaped(chosen, first)

    /** What one picture or clip costs, set up as close to the current choices as a model gets. */
    const priceOf = ({ model: other }: Offer): number | null =>
        estimateCost(
            other,
            isImageModel(other)
                ? comparedSettings(settings, other)
                : reconcileToModel(settings, other),
            count,
        )

    const compared = others.map((other) => {
        const theirs = bestOffer(other, connectedProviders)

        return { offer: theirs, cost: priceOf(theirs) }
    })
    const cost = compared.length > 0 ? priceOf(offer) : estimateCost(model, settings, count)
    const offers: PricedOffers = [{ offer, cost }, ...compared]

    return { offers, priceOf }
}
