import {
    isImageModel,
    ratioParts,
    type AspectRatio,
    type ImageModel,
    type ImageResolution,
    type Model,
} from '../catalog'
import { exactRatio } from '../first-image-ratio'
import { reconcileToModel } from './reconcile'
import type { ModeSettings } from './schema'

/** Smallest first, so the distance between two tiers is a number. */
const RESOLUTIONS: readonly ImageResolution[] = ['1K', '2K', '4K', '8K']

/** The closest shape on the model's list, which is the shape itself when it is there. */
export function nearestListed(ratio: string, { aspectRatios }: Model): AspectRatio {
    const [width = 1, height = 1] = ratio.split(':').map(Number)
    const off = (option: AspectRatio) => {
        const parts = ratioParts(option)

        return Math.abs(Math.log((parts.width * height) / (parts.height * width)))
    }

    return aspectRatios.reduce((best, option) => (off(option) < off(best) ? option : best))
}

/** The very shape on a model that can make it, also when it is not on its list, and else the closest listed one. */
export function nearestRatio(ratio: string, model: Model): AspectRatio {
    const [width = 1, height = 1] = ratio.split(':').map(Number)

    return (
        (isImageModel(model) ? exactRatio(width, height, model) : undefined) ??
        nearestListed(ratio, model)
    )
}

function nearestResolution(resolution: string, model: ImageModel): ImageResolution {
    const tier = (wanted: string) => RESOLUTIONS.findIndex((option) => option === wanted)
    const off = (option: ImageResolution) => Math.abs(tier(option) - tier(resolution))

    return model.resolutions.reduce((best, option) => (off(option) < off(best) ? option : best))
}

/**
 * One prompt sent to a model it was not set up for: the closest shape and size
 * that model has. Choosing a model resets what it lacks to its own default
 * instead, but there the new values are on screen before anything runs.
 */
export function nearestShape(settings: ModeSettings, model: ImageModel): ModeSettings {
    const { aspectRatio } = settings
    const nearest = reconcileToModel(
        { ...settings, resolution: nearestResolution(settings.resolution, model) },
        model,
    )

    // Its nearest shape can be one a model takes without listing it, so it is not reconciled.
    return aspectRatio === 'first-image'
        ? nearest
        : { ...nearest, aspectRatio: nearestRatio(aspectRatio, model) }
}
