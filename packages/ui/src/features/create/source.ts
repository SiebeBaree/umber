import {
    assetCapabilitiesOf,
    isImageModel,
    type AssetCapabilities,
    type GenerationMode,
    type Model,
} from './catalog'
import type { ModeSettings } from './settings/schema'

/**
 * The picture a composer starts from when it is not an empty page: the one open
 * in the viewer, about to be edited or turned into a clip. It goes along with
 * every send, ahead of anything attached, and the result is its next version.
 */
export interface ComposerSource {
    readonly file: File
    readonly parentId: string
    readonly rootId: string
    /** The number the result gets, one past the newest version there is. */
    readonly version: number
    /** What the composer starts out making. */
    readonly mode: GenerationMode
    /** What it was made with, which is where the composer starts in that mode. */
    readonly settings: Partial<ModeSettings>
}

/** What can still be attached beside the source. */
export interface AssetRoom extends AssetCapabilities {
    /** The source is the first frame already, so nothing is offered for that slot. */
    readonly startTaken?: boolean
}

/** Whether a model can work from a picture at all. Every video model takes a first frame. */
export function takesPicture(model: Model): boolean {
    return !isImageModel(model) || model.references.max > 0
}

/** A source is the first reference of a picture, or the first frame of a clip. */
export function roomFor(model: Model, source: ComposerSource | undefined): AssetRoom {
    const all = assetCapabilitiesOf(model)

    if (source === undefined) {
        return all
    }

    return all.frames
        ? { ...all, startTaken: true }
        : { ...all, maxReferences: Math.max(0, all.maxReferences - 1) }
}
