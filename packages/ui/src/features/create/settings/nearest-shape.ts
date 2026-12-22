import { ratioParts, type AspectRatio, type ImageModel, type ImageResolution } from '../catalog'
import { exactRatio } from '../first-image-ratio'
import { reconcileToModel } from './reconcile'
import type { ModeSettings } from './schema'

/** Smallest first, so the distance between two tiers is a number. */
const RESOLUTIONS: readonly ImageResolution[] = ['1K', '2K', '4K', '8K']

function nearestRatio(ratio: string, model: ImageModel): AspectRatio {
    const [width = 1, height = 1] = ratio.split(':').map(Number)
    const off = (option: AspectRatio) => {
        const parts = ratioParts(option)

        return Math.abs(Math.log((parts.width * height) / (parts.height * width)))
    }

    return (
        exactRatio(width, height, model) ??
        model.aspectRatios.reduce((best, option) => (off(option) < off(best) ? option : best))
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
