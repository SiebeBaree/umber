import type { Creation } from '../../gallery/records'
import type { GenerationJob } from '../../generate/job'
import { findModel } from '../catalog'
import type { Choices, ModeSettings } from './schema'

/**
 * What a creation was made with, as far as it is known. A model that is gone
 * and the tools are left out, which leaves the composer on a model of its own.
 */
function settingsOf({
    durationSeconds,
    kind,
    modelId,
    quality,
    ratio,
    resolution,
}: Creation | GenerationJob): Partial<ModeSettings> {
    return {
        ...(findModel(kind, modelId) === undefined ? {} : { modelId }),
        aspectRatio: ratio,
        ...(resolution ? { resolution } : {}),
        ...(quality ? { quality } : {}),
        // Unknown on an older clip, and 0 where the model chose it itself.
        ...(durationSeconds ? { durationSeconds } : {}),
    }
}

/** Everything as it usually is, but what this was made with for the next one of its kind. */
export function againChoices(made: Creation | GenerationJob, usual: Choices): Choices {
    const { kind } = made

    return { ...usual, [kind]: { ...usual[kind], ...settingsOf(made) } }
}

/** The same for one new version of it. Turned into the other kind, it keeps its shape. */
export function editChoices(creation: Creation, { image, video }: Choices): Choices {
    const { ratio: aspectRatio } = creation

    return againChoices(creation, {
        image: { ...image, aspectRatio, outputCount: 1 },
        video: { ...video, aspectRatio },
    })
}
