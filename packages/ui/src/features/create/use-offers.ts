import { useCallback, useEffect, useMemo, useState } from 'react'

import { useKeys } from '../keys/keys-context'
import { bestOffer, isImageModel, type AspectRatio, type Model, type Offer } from './catalog'
import { imageRatio } from './first-image-ratio'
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

/**
 * The settings with the first picture's own shape in place of "First image",
 * which is what a run gets too. Some makers charge by the pixel, so without it
 * there is no price. It is missing for the moment it takes to open the picture.
 */
function useShaped(settings: ModeSettings, first: File | undefined): ModeSettings {
    const [shape, setShape] = useState<{ readonly of: File; readonly ratio: AspectRatio }>()
    const wanted = settings.aspectRatio === 'first-image' ? first : undefined

    useEffect(() => {
        if (wanted !== undefined) {
            // One that cannot be read says so when it is sent.
            imageRatio(wanted).then(
                (ratio) => setShape({ of: wanted, ratio }),
                () => null,
            )
        }
    }, [wanted])

    return useMemo(
        () =>
            shape !== undefined && shape.of === wanted
                ? { ...settings, aspectRatio: shape.ratio }
                : settings,
        [settings, shape, wanted],
    )
}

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

/** The next send, priced. `files` are the pictures that go along with the prompt. */
export function useOffers(
    { model, offer, settings: chosen }: ComposerSettingsApi,
    others: readonly Model[],
    files: readonly File[],
) {
    const { connectedProviders } = useKeys()
    const settings = useShaped(chosen, files[0])
    const pictures = files.length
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
