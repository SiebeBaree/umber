import { expect, test } from 'vitest'

import {
    bestOffer,
    offersOf,
    type ImageQuality,
    type Model,
    type Price,
} from '../packages/ui/src/features/create/catalog'
import { IMAGE_MODELS } from '../packages/ui/src/features/create/catalog/image-models'
import {
    OPENROUTER_LISTINGS,
    RUNWAY_LISTINGS,
} from '../packages/ui/src/features/create/catalog/listings'
import { VIDEO_MODELS } from '../packages/ui/src/features/create/catalog/video-models'

const MODELS: readonly Model[] = [...IMAGE_MODELS, ...VIDEO_MODELS]

test('every model has a seller, and only a reseller names its own listing', () => {
    for (const model of MODELS) {
        const offers = offersOf(model)
        expect(offers, model.name).not.toHaveLength(0)
        for (const offer of offers) {
            expect(offer.listingId === undefined, model.name).toBe(offer.via === model.provider)
            expect(offer.model).toMatchObject({ id: model.id, name: model.name })
        }
    }
})

test("the maker's own key wins, and without any key the first seller sets the price", () => {
    const model = MODELS.find((candidate) => candidate.provider === 'google')
    if (model === undefined) throw new Error('No Google model in the catalog')
    expect(bestOffer(model, new Set(['openrouter', 'google'])).via).toBe('google')
    expect(bestOffer(model, new Set()).via).toBe('google')
})

test.each([
    ['OpenRouter', OPENROUTER_LISTINGS],
    ['Runway', RUNWAY_LISTINGS],
])('every %s listing sells a catalog model of its own kind', (_seller, listings) => {
    const kinds = new Map(MODELS.map(({ id, kind }) => [id, kind]))
    for (const [id, listing] of Object.entries(listings)) {
        expect(kinds.has(id), id).toBe(true)
        expect(listing[kinds.get(id) === 'image' ? 'video' : 'image'], id).toBeUndefined()
    }
})

/** Every price an offer can charge, tier by tier. */
function pricesOf(model: Model): readonly Price[] {
    const prices =
        model.kind === 'image'
            ? [
                  model.pricePerImage,
                  model.pricePerImageFromImage,
                  ...Object.values(model.quality?.pricePerImage ?? {}),
              ]
            : [model.pricePerSecond, model.pricePerSecondFromImage]

    return prices.filter((price) => price != null)
}

test('every offer has its own price for every resolution it sells', () => {
    for (const { via, model } of MODELS.flatMap((candidate) => offersOf(candidate))) {
        // Higgsfield publishes none.
        expect(pricesOf(model).length > 0, model.name).toBe(via !== 'higgsfield')
        for (const price of pricesOf(model)) {
            for (const resolution of model.resolutions) {
                // Read directly, because the app falls back to the cheapest tier in silence.
                const amount =
                    typeof price === 'object'
                        ? price[resolution]
                        : typeof price === 'function'
                          ? price({
                                resolution,
                                ratio: model.aspectRatios[0],
                                quality: 'high' satisfies ImageQuality,
                                references: 0,
                            })
                          : price
                expect(amount, `${model.name} via ${via} at ${resolution}`).toBeGreaterThan(0)
            }
        }
    }
})
