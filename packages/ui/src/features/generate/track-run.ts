import { track } from '../analytics/track'
import { AccessError, GenerationError, LostTouchError, RefusedError } from './errors'
import type { FinishedJob, RunningJob } from './job'

function aboutRun({ kind, modelId, via }: RunningJob | FinishedJob) {
    return { model: modelId, seller: via, kind }
}

export function trackSent(job: RunningJob, by: 'person' | 'agent'): void {
    const { count, durationSeconds, quality, ratio, resolution } = job

    track({
        event: 'run_sent',
        ...aboutRun(job),
        count,
        ratio,
        resolution,
        quality,
        clipSeconds: durationSeconds,
        by,
    })
}

export function trackMade(job: FinishedJob): void {
    const { count, estimatedCost, generationMs, outputs } = job
    const costs = outputs.flatMap(({ cost }) => cost ?? estimatedCost ?? [])

    track({
        event: 'run_finished',
        ...aboutRun(job),
        ended: outputs.length < count ? 'made_some' : 'made',
        seconds: generationMs === undefined ? undefined : Math.round(generationMs / 1000),
        usd: costs.length === 0 ? undefined : costs.reduce((sum, usd) => sum + usd, 0),
    })
}

function reasonOf(error: unknown) {
    if (error instanceof RefusedError) return 'refused'
    if (error instanceof AccessError) return 'access'
    if (error instanceof LostTouchError) return 'lost_touch'

    return error instanceof GenerationError ? 'seller' : 'unknown'
}

/** The kind of trouble it was. The sentence about it stays here: a seller can quote the prompt in it. */
export function trackFailed(job: RunningJob, error: unknown): void {
    track({
        event: 'run_finished',
        ...aboutRun(job),
        ended: 'failed',
        reason: reasonOf(error),
    })
}

export function trackStopped(job: RunningJob): void {
    track({ event: 'run_finished', ...aboutRun(job), ended: 'stopped' })
}
