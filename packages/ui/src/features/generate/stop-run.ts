import { saveFailure } from '../gallery/creations-db'
import type { RunningJob } from './job'
import { listPendingRuns, removePendingRun } from './pending-runs'
import type { CredentialsOf } from './run'
import { cancelRunwayTask } from './runway-api'

/** Runway is the only seller with a documented way to call a job off. */
async function callOff({ id, via }: RunningJob, credentialsOf: CredentialsOf): Promise<void> {
    if (via !== 'runway') {
        return
    }

    const pending = (await listPendingRuns()).find((run) => run.id === id)
    const credentials = await credentialsOf(via)

    if (pending !== undefined && credentials !== null) {
        await cancelRunwayTask(credentials['apiKey'] ?? '', pending.ticket)
    }
}

/**
 * Everything about a stopped run that outlives it: the seller hears of it where that
 * is possible, a restart does not bring it back, and the usage page knows that it
 * may still be billed.
 */
export async function forgetRun(job: RunningJob, credentialsOf: CredentialsOf): Promise<void> {
    const { askedAt: createdAt, id, modelId, modelName, via } = job

    // A seller out of reach is no reason to bring the run back.
    await callOff(job, credentialsOf).catch(() => null)
    await removePendingRun(id)
    await saveFailure({
        id,
        modelId,
        modelName,
        via,
        createdAt,
        failure: { reason: 'You stopped it.', charged: 'maybe' },
    })
}
