import { RECIPES, type Platform } from './platforms'
import type { SceneCard } from './scene-card'
import { DECKS } from './scenes'

/**
 * Choosing which scenes make up a set. Pure and seeded, so a set can be
 * reproduced in a test and nothing here touches state.
 *
 * Each pick takes a card that overlaps little with what the set already holds,
 * with some chance in it. The decks are big enough that a set repeats no place,
 * outfit or pose. When recent sets have used much of a deck, it repeats the
 * least noticeable things first, rather than fail.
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
 * same sweater, room or posture twice gives a set away, so no number of small
 * things adds up to one of those. The same weather or distance only makes a set
 * a little dull.
 */
const OVERLAP = { place: 100, outfit: 100, pose: 100, light: 2, framing: 2, gaze: 1 } as const

const OVERLAP_TAGS = ['place', 'outfit', 'pose', 'light', 'framing', 'gaze'] as const

/**
 * More than one big thing repeated, less than two: a scene from last week beats
 * a set that wears the same coat in the same street.
 */
const RECENT_PENALTY = 150

/**
 * How much chance goes into a pick. Without it the few scenes in rare light or
 * from an unusual distance would be in nearly every set.
 */
const CHANCE = 14

/** Enough for the largest set of the smallest deck to come out without repeats. */
const MAX_DRAWS = 24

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

/** Fine once in a set. Two selfies read as a feed of selfies, and two backs as nobody at all. */
const ONCE: readonly ((card: SceneCard) => boolean)[] = [
    ({ shotBy }) => shotBy === 'selfie' || shotBy === 'mirror',
    ({ gaze }) => gaze === 'hidden',
]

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
        !ONCE.some((is) => is(card) && chosen.some((other) => is(other))) &&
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

/** How many times these cards show a place, an outfit or a pose that another one already has. */
function repeats(cards: readonly SceneCard[]): number {
    return (['place', 'outfit', 'pose'] as const).reduce(
        (total, tag) => total + cards.length - new Set(cards.map((card) => card[tag])).size,
        0,
    )
}

/** One go at a set: every position takes the best card that is left. */
function draw(
    { count, kept = [], platform, position = kept.length, recent = [] }: PickOptions,
    random: () => number,
): readonly SceneCard[] {
    const recentIds = new Set(recent)
    const size = kept.length + count
    const picked: SceneCard[] = []

    for (let index = 0; index < count; index++) {
        const chosen = [...kept, ...picked]
        const [best] = candidatesFor(platform, position + index, chosen, size)
            .map((card) => ({
                card,
                score:
                    overlap(card, chosen) +
                    (recentIds.has(card.id) ? RECENT_PENALTY : 0) +
                    random() * CHANCE,
            }))
            .toSorted((one, other) => one.score - other.score)

        if (best === undefined) {
            break
        }

        picked.push(best.card)
    }

    return picked
}

/**
 * Picks `count` new cards for a set, in order. Returns fewer only when the
 * platform's whole deck is already in the set.
 *
 * A big set can use up its options early and end on a repeat that other first
 * picks would have avoided, so it draws again until nothing repeats, a few
 * times at most.
 */
export function pickScenes(options: PickOptions): readonly SceneCard[] {
    const { kept = [], seed } = options
    const random = seeded(seed)
    let best = draw(options, random)

    for (let again = 1; again < MAX_DRAWS && repeats([...kept, ...best]) > 0; again++) {
        const next = draw(options, random)

        if (repeats([...kept, ...next]) < repeats([...kept, ...best])) {
            best = next
        }
    }

    return best
}
