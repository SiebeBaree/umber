import { pictureCount } from '../../lib/picture-count'
import { limitOf, type AssetRoom } from './source'

/**
 * The pure half of the composer's attachments: what a slot is, and how an
 * attached set is forced to fit a model's declared capabilities. Everything
 * stateful lives in `use-composer-assets`.
 */

export type AssetSlot = 'reference' | 'start' | 'end'

export interface ComposerAsset {
    readonly id: string
    readonly file: File
    readonly slot: AssetSlot
}

interface AssetFit {
    readonly kept: readonly ComposerAsset[]
    readonly notice: string | null
}

function asReference(asset: ComposerAsset): ComposerAsset {
    return asset.slot === 'reference' ? asset : { ...asset, slot: 'reference' }
}

/**
 * The slot corrections `fitAssets` makes before any counting: frames collapse
 * into references on a model without frame slots, a last frame leaves when the
 * model has no concept of one, and on a model whose reference room is too
 * small the first reference keeps its old meaning by becoming the first frame,
 * unless the picture being edited is that frame already.
 */
function reslotted(
    assets: readonly ComposerAsset[],
    room: AssetRoom,
    notices: string[],
): readonly ComposerAsset[] {
    if (!room.frames) {
        return assets.map((asset) => asReference(asset))
    }

    let fitted = assets

    if (!room.lastFrame && fitted.some((asset) => asset.slot === 'end')) {
        notices.push(`Removed the last frame. ${room.model.name} doesn't take one.`)
        fitted = fitted.filter((asset) => asset.slot !== 'end')
    }

    if (!room.startTaken && !fitted.some((asset) => asset.slot === 'start')) {
        const first = fitted.find((asset) => asset.slot === 'reference')

        if (first !== undefined && fitted.length > room.maxReferences) {
            const promoted = [...fitted]
            promoted[promoted.indexOf(first)] = { ...first, slot: 'start' }
            fitted = promoted
            notices.push('The first picture is the first frame now.')
        }
    }

    return fitted
}

/** One asset per frame slot, then the model's own cap on references. */
function capped(
    assets: readonly ComposerAsset[],
    room: AssetRoom,
    notices: string[],
): readonly ComposerAsset[] {
    const kept: ComposerAsset[] = []
    let references = 0

    for (const asset of assets) {
        if (asset.slot !== 'reference') {
            if (!kept.some((taken) => taken.slot === asset.slot)) {
                kept.push(asset)
            }
        } else if (references < room.maxReferences) {
            kept.push(asset)
            references += 1
        }
    }

    const overflow = assets.filter((asset) => asset.slot === 'reference').length - references

    if (overflow > 0) {
        notices.push(`Removed ${pictureCount(overflow)}. ${limitOf(room.model)}.`)
    }

    return kept
}

/**
 * Forces an attached set to be valid for a model — the asset counterpart of
 * `reconcileToModel`. Frames on an image model become plain references, a
 * reference on a video model becomes the first frame sooner than being lost,
 * and whatever the model cannot take is dropped and said out loud.
 */
export function fitAssets(assets: readonly ComposerAsset[], room: AssetRoom): AssetFit {
    const notices: string[] = []

    const fitted = reslotted(assets, room, notices)
    const kept = capped(fitted, room, notices)

    // Same members in the same order means nothing actually changed; handing
    // back the original array lets callers skip a no-op commit.
    const unchanged =
        kept.length === assets.length && kept.every((asset, index) => asset === assets[index])

    return {
        kept: unchanged ? assets : kept,
        notice: notices.length === 0 ? null : notices.join(' '),
    }
}

/** Every use a model has for a picture. */
export function slotsFor({
    frames,
    lastFrame,
    maxReferences,
    startTaken,
}: AssetRoom): readonly AssetSlot[] {
    const takes = {
        start: frames && !startTaken,
        end: frames && lastFrame,
        reference: maxReferences > 0,
    }

    return (['start', 'end', 'reference'] as const).filter((slot) => takes[slot])
}

/**
 * Where files land when they arrive without naming a slot, pasted from the
 * clipboard or dropped onto the page. References when the model takes them, and
 * otherwise the first frame there is room for. Null means that there is no room
 * for any file, and then the paste and drop listeners stay off entirely.
 */
export function intakeSlot(room: AssetRoom): AssetSlot | null {
    const slots = slotsFor(room)

    return slots.find((slot) => slot === 'reference') ?? slots[0] ?? null
}

export function toAsset(file: File, slot: AssetSlot): ComposerAsset {
    return { id: crypto.randomUUID(), file, slot }
}

interface Placement {
    readonly next: readonly ComposerAsset[] | null
    readonly notice: string | null
}

/** Where newly picked files land: a frame slot replaces, references append. */
export function placed(
    current: readonly ComposerAsset[],
    files: readonly File[],
    slot: AssetSlot,
    room: AssetRoom,
): Placement {
    const isFrame = slot !== 'reference'
    const there = current.filter((asset) => asset.slot === slot)
    const staying = isFrame ? current.filter((asset) => !there.includes(asset)) : current
    const taken = files.slice(0, isFrame ? 1 : Math.max(0, room.maxReferences - there.length))
    const reason = isFrame ? 'A frame is one picture' : limitOf(room.model)

    return {
        next: taken.length === 0 ? null : [...staying, ...taken.map((file) => toAsset(file, slot))],
        notice:
            taken.length < files.length
                ? `Kept ${taken.length} of ${pictureCount(files.length)}. ${reason}.`
                : null,
    }
}
