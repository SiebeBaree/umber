import type { AspectRatio, PixelSize } from '../create/catalog'
import type { Creation } from '../gallery/records'

/**
 * A set of planned pictures and the pure changes any template makes to one.
 * What goes into a set is up to the template: `profile/`, `website/` and
 * `product/` each bring their own shots and wrap their own rules around the
 * text. The hooks here own the state and the renders.
 */

/** One picture a template can make. */
export interface ShotCard {
    readonly id: string
    /** Shown under the picture. */
    readonly title: string
    /** What the user reads and edits. The template adds its rules around it. */
    readonly prompt: string
    /** The shape asked of the model. */
    readonly ratio: AspectRatio
    /** The exact size this picture is exported at, cropped from the middle. The tile shows that crop. */
    readonly exportSize?: PixelSize
}

export interface ShotPhoto {
    /** The landed picture, with an object URL owned by the set's hook. */
    readonly image: Creation
    /** The file itself, for an export or as the reference of another shot. */
    readonly file: Blob
    /** The text it was rendered from, which cancelling an edit goes back to. */
    readonly card: ShotCard
    readonly scene: string
}

export interface Shot {
    readonly id: string
    readonly card: ShotCard
    /** The card's text as it stands, edits included. */
    readonly scene: string
    readonly status: 'idle' | 'queued' | 'rendering'
    readonly photo: ShotPhoto | null
    /** A rendered shot reopened as a prompt. Its photo stays until it is replaced. */
    readonly editing: boolean
}

export interface ShotSet {
    readonly shots: readonly Shot[]
}

export function freshShot(card: ShotCard): Shot {
    return {
        id: crypto.randomUUID(),
        card,
        scene: card.prompt,
        status: 'idle',
        photo: null,
        editing: false,
    }
}

/** Whether the shot shows its prompt card, which is also what Make renders. */
export function showsPrompt(shot: Shot): boolean {
    return shot.status === 'idle' && (shot.photo === null || shot.editing)
}

/** True while anything in the set is queued or rendering. */
export function isBusy(set: ShotSet | null): boolean {
    return set?.shots.some((shot) => shot.status !== 'idle') ?? false
}

/** The shape a tile takes: the crop that gets exported, or what the model was asked for. */
export function shownRatio({ exportSize, ratio }: ShotCard): AspectRatio {
    return exportSize === undefined ? ratio : `${exportSize.width}:${exportSize.height}`
}

export function withShot<Set extends ShotSet>(
    set: Set,
    id: string,
    change: (shot: Shot) => Shot,
): Set {
    return { ...set, shots: set.shots.map((shot) => (shot.id === id ? change(shot) : shot)) }
}

/**
 * The set as it is on screen, without the pictures deleted from the gallery
 * since they landed. One that is being made again keeps its place.
 */
export function withoutDeleted<Set extends ShotSet>(
    set: Set,
    gone: ReadonlySet<string>,
): Set | null {
    const shots = set.shots.filter(
        (shot) =>
            shot.photo === null ||
            shot.editing ||
            shot.status !== 'idle' ||
            !gone.has(shot.photo.image.id),
    )

    if (shots.length === set.shots.length) {
        return set
    }

    return shots.length === 0 ? null : { ...set, shots }
}

/** Drops a shot that never became a picture. The last one takes the set with it. */
export function withoutShot<Set extends ShotSet>(set: Set, id: string): Set | null {
    const shots = set.shots.filter(
        (shot) => shot.id !== id || shot.status !== 'idle' || shot.photo !== null,
    )

    return shots.length === 0 ? null : { ...set, shots }
}

/** The object URLs a set's photos are shown through. */
export function photoUrls(set: ShotSet | null): ReadonlySet<string> {
    return new Set(
        set?.shots.flatMap((shot) => (shot.photo === null ? [] : [shot.photo.image.url])),
    )
}
