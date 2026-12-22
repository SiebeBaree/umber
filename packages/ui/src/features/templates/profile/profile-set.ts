import { freshShot, type Shot, type ShotSet } from '../template-set'
import { pickScenes } from './pick-scenes'
import { RECIPES, type Platform } from './platforms'
import type { SceneCard } from './scene-card'
import { sceneById } from './scenes'

/** A set of photos of one person, for one profile. */
export interface ProfileSet extends ShotSet {
    readonly platform: Platform
}

/** A seed for each new pick, so shuffling twice gives two different sets. */
export function randomSeed(): number {
    return Math.floor(Math.random() * 2 ** 32)
}

/** The scene as this platform shows it: the shape is the platform's, not the scene's. */
function cardFor({ id, prompt, title }: SceneCard, platform: Platform) {
    return { id, title, prompt, ratio: RECIPES[platform].ratio }
}

/** The tagged scenes behind the shots, which new picks are spread against. */
function scenesOf(shots: readonly Shot[]): readonly SceneCard[] {
    return shots.flatMap((shot) => sceneById(shot.card.id) ?? [])
}

/** A planned card nobody has touched: the only kind Shuffle and shrinking replace. */
export function untouched(shot: Shot): boolean {
    return shot.status === 'idle' && shot.photo === null && shot.scene === shot.card.prompt
}

export function planned(platform: Platform, count: number, recent: readonly string[]): ProfileSet {
    const scenes = pickScenes({ platform, count, recent, seed: randomSeed() })

    return { platform, shots: scenes.map((scene) => freshShot(cardFor(scene, platform))) }
}

/**
 * Grows the set with new picks at the end, or drops untouched cards from the
 * end. Edits, photos and renders in progress are never given up to a stepper.
 */
export function resized(set: ProfileSet, count: number, recent: readonly string[]): ProfileSet {
    const { platform, shots } = set

    if (count > shots.length) {
        const scenes = pickScenes({
            platform,
            count: count - shots.length,
            kept: scenesOf(shots),
            recent,
            seed: randomSeed(),
        })

        return {
            ...set,
            shots: [...shots, ...scenes.map((scene) => freshShot(cardFor(scene, platform)))],
        }
    }

    let surplus = shots.length - count
    const kept = shots
        .toReversed()
        .filter((shot) => {
            if (surplus > 0 && untouched(shot)) {
                surplus -= 1

                return false
            }

            return true
        })
        .toReversed()

    return { ...set, shots: kept }
}

/** Puts a different scene in one shot's place. Its edits go with the old scene. */
export function swapped(set: ProfileSet, id: string, recent: readonly string[]): ProfileSet {
    const position = set.shots.findIndex((shot) => shot.id === id)
    const [scene] = pickScenes({
        platform: set.platform,
        count: 1,
        kept: scenesOf(set.shots),
        position,
        recent,
        seed: randomSeed(),
    })

    if (scene === undefined) {
        return set
    }

    const card = cardFor(scene, set.platform)

    return {
        ...set,
        shots: set.shots.map((shot) =>
            shot.id === id ? { ...shot, card, scene: card.prompt } : shot,
        ),
    }
}

/**
 * New scenes for every untouched card. Edited, rendered and rendering ones keep
 * theirs, and the cards on screen count as recent so the shuffle shows
 * something new.
 */
export function shuffled(set: ProfileSet, recent: readonly string[]): ProfileSet {
    const avoid = [...recent, ...set.shots.map((shot) => shot.card.id)]
    const kept = [...scenesOf(set.shots.filter((shot) => !untouched(shot)))]

    return {
        ...set,
        shots: set.shots.map((shot, position) => {
            if (!untouched(shot)) {
                return shot
            }

            const [scene] = pickScenes({
                platform: set.platform,
                count: 1,
                kept,
                position,
                recent: avoid,
                seed: randomSeed(),
            })

            if (scene === undefined) {
                return shot
            }

            kept.push(scene)

            const card = cardFor(scene, set.platform)

            return { ...shot, card, scene: card.prompt }
        }),
    }
}
