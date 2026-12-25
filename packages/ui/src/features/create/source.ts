import { pictureCount } from '../../lib/picture-count'
import {
    assetCapabilitiesOf,
    type AspectRatio,
    type AssetCapabilities,
    type Model,
} from './catalog'

/**
 * The picture a composer starts from when it is not an empty page: the open one,
 * about to be changed or turned into a clip. It goes along with every send, ahead
 * of anything attached, and the result is its next version.
 */
export interface ComposerSource {
    readonly ratio: AspectRatio
    /** Its file, or the frame its clip stands at, as it is when this is called. */
    readonly open: () => File | Promise<File>
    readonly parentId: string
    readonly rootId: string
    /** The number the result gets, one past the newest version there is. */
    readonly version: number
}

/** What can still be attached beside the source. */
export interface AssetRoom extends AssetCapabilities {
    readonly model: Model
    /** The source is the first frame already, so nothing is offered for that slot. */
    readonly startTaken: boolean
}

/** Whether a model can work from a picture at all, as its first frame or as a reference. */
export function takesPicture(model: Model): boolean {
    const { frames, maxReferences } = assetCapabilitiesOf(model)

    return frames || maxReferences > 0
}

/** "Kling Image 3 takes 1 picture": why a model cannot work with what goes along. */
export function limitOf(model: Model): string {
    const { maxReferences } = assetCapabilitiesOf(model)

    return `${model.name} takes ${maxReferences === 0 ? 'no pictures' : pictureCount(maxReferences)}`
}

/** A source is the first frame of a clip, or the first reference where a model has no frames. */
export function roomFor(model: Model, hasSource: boolean): AssetRoom {
    const all = assetCapabilitiesOf(model)
    const startTaken = hasSource && all.frames
    const taken = hasSource && !all.frames ? 1 : 0

    return { ...all, model, startTaken, maxReferences: Math.max(0, all.maxReferences - taken) }
}
