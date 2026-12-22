import { RECIPES, type Platform } from './platforms'
import type { SceneCard } from './scene-card'
import { DECKS } from './scenes'

/**
 * Choosing which scenes make up a set. Pure and seeded, so a set can be
 * reproduced in a test and nothing here touches state.
 *
 * Each pick takes the card that overlaps least with what the set already holds.
 * The decks are big enough that this never repeats a place, an outfit or a pose
 * in a set of the usual size. Larger sets and used up decks repeat the least
 * noticeable things first, rather than fail.
 */

export interface PickOptions {
    readonly platform: Platform
    /** How many new cards to pick. */
    readonly count: number
    readonly seed: number
    /** Cards already in the set, which new picks avoid and are spread against. */
    readonly kept?: readonly SceneCard[]
    /**
     * The position the first new card takes in the set, which decides which of
     * the recipe's opening slots it fills. Defaults to just after `kept`.
     */
    readonly position?: number
    /** Ids from recent sets, which lose to anything else that fits as well. */
    readonly recent?: readonly string[]
}

/**
 * What it costs to share something with a card that is already in the set. The
 * same sweater, room or posture twice gives a set away; the same weather or
 * distance only makes it a little dull.
 */
const OVERLAP = { place: 8, outfit: 8, pose: 8, light: 2, framing: 2, gaze: 1 } as const

const OVERLAP_TAGS = ['place', 'outfit', 'pose', 'light', 'framing', 'gaze'] as const

/**
 * More than one thing repeated, less than two: a scene from last week beats a
 * set that wears the same coat in the same street.
 */
const RECENT_PENALTY = 12

/** One selfie in a set reads as a person; two read as a feed of selfies. */
const MAX_SELFIES = 1

/** Mulberry32: small, fast and plenty random for shuffling a deck. */
function seeded(seed: number): () => number {
    let state = seed >>> 0

    return () => {
        state = (state + 0x6d2b79f5) >>> 0
        let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
        mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed

        return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296
    }
}

function overlap(card: SceneCard, chosen: readonly SceneCard[]): number {
    const shared = chosen.flatMap((other) => OVERLAP_TAGS.filter((tag) => other[tag] === card[tag]))

    return shared.reduce((total, tag) => total + OVERLAP[tag], 0)
}

function isSelfie({ shotBy }: SceneCard): boolean {
    return shotBy === 'selfie' || shotBy === 'mirror'
}

/** Whether adding `card` keeps a set of `size` inside the recipe's limits. */
function withinLimits(
    card: SceneCard,
    chosen: readonly SceneCard[],
    platform: Platform,
    size: number,
): boolean {
    const { awayShare, limits } = RECIPES[platform]
    const limit = limits[card.slot] ?? Infinity
    const sameSlot = chosen.filter((other) => other.slot === card.slot).length
    const looksAway = chosen.filter((other) => other.gaze !== 'camera').length

    return (
        sameSlot < limit &&
        (!isSelfie(card) || chosen.filter((other) => isSelfie(other)).length < MAX_SELFIES) &&
        (card.gaze === 'camera' || looksAway < Math.round(size * awayShare))
    )
}

/** The unused cards that may take this position: the right kind of photo first, then any. */
function candidatesFor(
    platform: Platform,
    position: number,
    chosen: readonly SceneCard[],
    size: number,
): readonly SceneCard[] {
    const unused = DECKS[platform].filter((card) => !chosen.some((other) => other.id === card.id))
    const allowed = unused.filter((card) => withinLimits(card, chosen, platform, size))
    // Limits give way before the set comes up short.
    const fitting = allowed.length > 0 ? allowed : unused
    const inSlot = fitting.filter((card) => card.slot === RECIPES[platform].opening[position])

    return inSlot.length > 0 ? inSlot : fitting
}

/**
 * Picks `count` new cards for a set, in order. Returns fewer only when the
 * platform's whole deck is already in the set.
 */
export function pickScenes({
    count,
    kept = [],
    platform,
    position = kept.length,
    recent = [],
    seed,
}: PickOptions): readonly SceneCard[] {
    const random = seeded(seed)
    const recentIds = new Set(recent)
    const size = kept.length + count
    const picked: SceneCard[] = []

    for (let index = 0; index < count; index++) {
        const chosen = [...kept, ...picked]
        const scored = candidatesFor(platform, position + index, chosen, size).map((card) => ({
            card,
            score: overlap(card, chosen) + (recentIds.has(card.id) ? RECENT_PENALTY : 0),
        }))
        const best = Math.min(...scored.map((entry) => entry.score))
        const tied = scored.filter((entry) => entry.score === best)
        const pick = tied[Math.floor(random() * tied.length)]

        if (pick === undefined) {
            break
        }

        picked.push(pick.card)
    }

    return picked
}
