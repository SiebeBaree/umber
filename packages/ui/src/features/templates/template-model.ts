import { IMAGE_MODELS, type AspectRatio, type ImageModel, type Offer } from '../create/catalog'
import { estimateCost } from '../create/pricing'
import type { ModeSettings } from '../create/settings/schema'
import type { ShotCard } from './template-set'

/** A catalog model by id. A missing one is a mistake in the catalog, not something to show. */
function imageModel(id: string): ImageModel {
    const model = IMAGE_MODELS.find((candidate) => candidate.id === id)

    if (model === undefined) {
        throw new Error(`Templates needs ${id} in the catalog`)
    }

    return model
}

/**
 * Photos of a person render on this. No picker: the feature rests on how well
 * it keeps a face, and nothing else has been compared yet.
 */
export const PORTRAIT_MODEL = imageModel('nano-banana-pro')

/** Website and product pictures. A third of the price, and it follows references well. */
export const PICTURE_MODEL = imageModel('nano-banana-3')

/** What one Templates picture asks for, on the model as the seller offers it. */
export function templateSettings(model: ImageModel, ratio: AspectRatio): ModeSettings {
    return {
        modelId: model.id,
        aspectRatio: ratio,
        resolution: model.resolutions.includes('2K') ? '2K' : model.resolutions[0],
        quality: 'medium',
        outputCount: 1,
        durationSeconds: 0,
    }
}

/** What these pictures cost together. Null when one of them has no known price. */
export function estimateShots(
    { model }: Offer<ImageModel>,
    cards: readonly Pick<ShotCard, 'ratio'>[],
    references: number,
): number | null {
    return cards.reduce<number | null>((total, { ratio }) => {
        const cost = estimateCost(model, templateSettings(model, ratio), references)

        return total === null || cost === null ? null : total + cost
    }, 0)
}
