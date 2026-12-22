import { showsPrompt, isBusy, type Shot, type ShotSet } from './template-set'
import { sameBrief, type Brief } from './use-brief'

/** A set made from the words and pictures in the bar, as they were when it started. */
export interface BriefSet extends ShotSet {
    readonly brief: Brief
}

/**
 * Where a set stands, which decides what the bar's button does.
 * - `start`: there is no set yet, or the bar now asks for another one
 * - `prompts`: some pictures on screen show their prompt and wait to be made
 * - `busy`: everything asked for is on its way
 * - `done`: every picture on screen landed
 */
export type BriefStage = 'start' | 'prompts' | 'busy' | 'done'

export function briefStage(
    set: BriefSet | null,
    brief: Brief,
    /** The shots on screen, for a template that keeps some of them out of sight. */
    shown: readonly Shot[] = set?.shots ?? [],
): BriefStage {
    if (set === null || !sameBrief(set.brief, brief)) {
        return 'start'
    }

    if (shown.some((shot) => showsPrompt(shot))) {
        return 'prompts'
    }

    return isBusy(set) ? 'busy' : 'done'
}
