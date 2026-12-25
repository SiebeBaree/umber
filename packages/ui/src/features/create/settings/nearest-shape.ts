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
import type { ModeSettings, RunSettings } from './schema'

/** Smallest first, so the distance between two tiers is a number. */
const RESOLUTIONS: readonly ImageResolution[] = ['720p', '1K', '1080p', '2K', '4K', '8K']

/** The sides of a shape that was stored, which can be any words. Nothing is near those, and nothing breaks. */
function sidesOf(ratio: string) {
    const [width = 1, height = 1] = ratio.split(':').map(Number)

    return { width, height }
}

/** The closest shape on the model's list, which is the shape itself when it is there. */
export function nearestListed(ratio: string, { aspectRatios }: Model): AspectRatio {
    const { height, width } = sidesOf(ratio)
    const off = (option: AspectRatio) => {
        const parts = ratioParts(option)

        return Math.abs(Math.log((parts.width * height) / (parts.height * width)))
    }

    return aspectRatios.reduce((best, option) => (off(option) < off(best) ? option : best))
}

/** The very shape on a model that can make it, also when it is not on its list, and else the closest listed one. */
export function nearestRatio(ratio: string, model: Model): AspectRatio {
    const { height, width } = sidesOf(ratio)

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
 * What a model of a comparison is asked for: one picture, in the closest shape
 * and size it has. Choosing a model resets what it lacks to its own default
 * instead, but there the new values are on screen before anything runs.
 */
export function comparedSettings(settings: RunSettings, model: ImageModel): RunSettings
export function comparedSettings(settings: ModeSettings, model: ImageModel): ModeSettings
export function comparedSettings(settings: ModeSettings, model: ImageModel): ModeSettings {
    const { aspectRatio } = settings
    const resolution = nearestResolution(settings.resolution, model)
    const nearest = reconcileToModel({ ...settings, resolution, outputCount: 1 }, model)

    // Its nearest shape can be one a model takes without listing it, so it is not reconciled.
    return aspectRatio === 'first-image'
        ? nearest
        : { ...nearest, aspectRatio: nearestRatio(aspectRatio, model) }
}
