import {
    offersOf,
    type ImageModel,
    type Model,
    type ProviderId,
    type VideoModel,
} from '../packages/ui/src/features/create/catalog'
// Straight from the lists, so a price stays covered after its model retires.
import { IMAGE_MODELS } from '../packages/ui/src/features/create/catalog/image-models'
import { VIDEO_MODELS } from '../packages/ui/src/features/create/catalog/video-models'
import { estimateCost } from '../packages/ui/src/features/create/pricing'
import type { ModeSettings } from '../packages/ui/src/features/create/settings/schema'

/*
 * What the catalog charges for a run, for the tests that hold it to the
 * figures the vendors publish.
 */

export const BASE: ModeSettings = {
    modelId: '',
    aspectRatio: '1:1',
    resolution: '1K',
    quality: 'high',
    outputCount: 1,
    durationSeconds: 5,
}

function byId<M extends Model>(models: readonly M[], id: string): M {
    const found = models.find((model) => model.id === id)

    if (found === undefined) {
        throw new Error(`No model ${id} in the catalog`)
    }

    return found
}

export function image(id: string): ImageModel {
    return byId(IMAGE_MODELS, id)
}

export function video(id: string): VideoModel {
    return byId(VIDEO_MODELS, id)
}

/** The model as a seller other than its maker sells it. */
export function resold(model: Model, via: ProviderId): Model {
    const offer = offersOf(model).find((candidate) => candidate.via === via)

    if (offer === undefined) {
        throw new Error(`${via} does not sell ${model.name}`)
    }

    return offer.model
}

export function costOf(model: Model, settings: Partial<ModeSettings>, references = 0): number {
    const cost = estimateCost(model, { ...BASE, ...settings }, references)

    if (cost === null) {
        throw new Error(`No cost estimate for ${model.id}`)
    }

    return cost
}
