import {
    assetCapabilitiesOf,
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

/** Whether a model can work from a picture at all, as its first frame or as a reference. */
export function takesPicture(model: Model): boolean {
    const { frames, maxReferences } = assetCapabilitiesOf(model)

    return frames || maxReferences > 0
}

/** "Kling Image 3 takes 1 picture": why a model cannot work with what goes along. */
export function limitOf(model: Model): string {
    const { maxReferences } = assetCapabilitiesOf(model)
    const count = maxReferences === 0 ? 'no' : maxReferences

    return `${model.name} takes ${count} ${maxReferences === 1 ? 'picture' : 'pictures'}`
}

/** A source is the first frame of a clip, or the first reference where a model has no frames. */
export function roomFor(model: Model, source: ComposerSource | undefined): AssetRoom {
    const all = assetCapabilitiesOf(model)

    if (source === undefined) {
        return all
    }

    return all.frames
        ? { ...all, startTaken: true }
        : { ...all, maxReferences: Math.max(0, all.maxReferences - 1) }
}
