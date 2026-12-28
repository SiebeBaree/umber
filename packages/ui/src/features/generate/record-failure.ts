import { saveFailure } from '../gallery/creations-db'
import { messageOf } from './errors'
import type { RunningJob } from './job'
import { removePendingRun } from './pending-runs'
import { trackFailed } from './track-run'

/** Bookkeeping that must never turn a finished render into a failed one. */
export function quietly(work: Promise<unknown>): void {
    void work.catch(() => null)
}

/** A run that made nothing: why, and whether the provider may bill for it all the same. */
export interface RunFailure {
    readonly error: string
    readonly charged: 'no' | 'maybe'
}

/**
 * Writes down a run that made nothing, and returns what to tell its owner.
 * `kept` is whether its ticket stays, because the provider may still be working on it.
 */
export function recordFailure(
    job: RunningJob,
    error: unknown,
    { charged, kept }: Pick<RunFailure, 'charged'> & { readonly kept: boolean },
): string {
    const reason = messageOf(error)

    // Asked for again when its key comes back or the next time Umber starts.
    if (kept) {
        return `${reason} Umber looks for the video again when you reopen it.`
    }

    const { askedAt: createdAt, id, modelId, modelName, via } = job
    const failure = { reason, charged }
    trackFailed(job, error)
    quietly(removePendingRun(id))
    quietly(saveFailure({ id, modelId, modelName, via, createdAt, failure }))

    return reason
}
