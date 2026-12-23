import { briefStage, type BriefSet, type BriefStage } from '../brief-set'
import { freshShot, type Shot } from '../template-set'
import type { Brief } from '../use-brief'
import { DIRECTIONS, FOLLOW_UPS } from './website-shots'

/**
 * Three directions first, then the rest of the pictures for the one that was
 * chosen. Each direction keeps its own rest, so trying another one throws
 * nothing away.
 */
export interface WebsiteSet extends BriefSet {
    /** The chosen direction, by shot id. */
    readonly picked: string | null
    /** The direction each other picture was made for, both by shot id. */
    readonly follows: Readonly<Record<string, string>>
}

export function websiteSet(brief: Brief): WebsiteSet {
    return { brief, shots: DIRECTIONS.map((card) => freshShot(card)), picked: null, follows: {} }
}

export function directionsOf(set: WebsiteSet): readonly Shot[] {
    return set.shots.filter((shot) => set.follows[shot.id] === undefined)
}

/** The other pictures of the chosen direction. Empty until they are asked for. */
export function followUpsOf(set: WebsiteSet): readonly Shot[] {
    return set.picked === null
        ? []
        : set.shots.filter((shot) => set.follows[shot.id] === set.picked)
}

/** The direction a picture follows, or undefined for a direction itself. */
export function heroOf(set: WebsiteSet, shot: Shot): Shot | undefined {
    return set.shots.find((candidate) => candidate.id === set.follows[shot.id])
}

/** Adds the rest of the pictures for a direction, in place of the rest that was made for it before. */
export function withFollowUps(set: WebsiteSet, direction: string): WebsiteSet {
    const added = FOLLOW_UPS.map((card) => freshShot(card))

    return {
        ...set,
        shots: [...set.shots.filter((shot) => set.follows[shot.id] !== direction), ...added],
        follows: {
            ...set.follows,
            ...Object.fromEntries(added.map((shot) => [shot.id, direction])),
        },
    }
}

/** Everything on screen: the directions, and the rest of the chosen one. */
export function shownShots(set: WebsiteSet | null): readonly Shot[] {
    return set === null ? [] : [...directionsOf(set), ...followUpsOf(set)]
}

type WebsiteStage = BriefStage | 'follow' | 'pick'

/**
 * Where a website set stands. Past the shared stages it waits for a direction
 * (`pick`), then for the rest to be made (`follow`), and ends as `done`. A
 * direction deleted before the rest was made leaves the others to pick from.
 */
export function websiteStage(set: WebsiteSet | null, brief: Brief): WebsiteStage {
    const stage = briefStage(set, brief, shownShots(set))

    if (set === null || stage !== 'done') {
        return stage
    }

    if (followUpsOf(set).length > 0) {
        return 'done'
    }

    return directionsOf(set).some((shot) => shot.id === set.picked) ? 'follow' : 'pick'
}
