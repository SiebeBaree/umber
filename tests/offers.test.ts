import { expect, test } from 'vitest'

import {
    bestOffer,
    IMAGE_MODELS,
    offersOf,
    VIDEO_MODELS,
} from '../packages/ui/src/features/create/catalog'

const MODELS = [...IMAGE_MODELS, ...VIDEO_MODELS]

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
