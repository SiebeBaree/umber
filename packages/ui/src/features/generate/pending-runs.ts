import { hasLocalDb, withStores } from '../gallery/local-db'
import type { RunningJob } from './job'

/**
 * Video jobs a provider has accepted and not yet delivered, written down before
 * the first check. A clip takes minutes and is paid for when it is accepted, so
 * quitting halfway must not cost it: on the next start Umber asks for it again.
 * One whose key is gone waits here until that key is back. After a week without
 * the clip it is over.
 */
interface PendingRun {
    /** The job's own id. */
    readonly id: string
    readonly job: RunningJob
    /** The provider's id for the job. */
    readonly ticket: string
}

const WEEK = 7 * 24 * 60 * 60_000

/** No maker keeps a finished clip for a week, so after that a ticket gets one last try. */
export function isLastTry({ startedAt = 0 }: RunningJob): boolean {
    return Date.now() - startedAt > WEEK
}

const memory = new Map<string, PendingRun>()

export async function savePendingRun(run: PendingRun): Promise<void> {
    if (!hasLocalDb()) {
        memory.set(run.id, run)

        return
    }

    await withStores(['runs'], 'readwrite', (store) => store('runs').put(run))
}

export async function removePendingRun(id: string): Promise<void> {
    if (!hasLocalDb()) {
        memory.delete(id)

        return
    }

    await withStores(['runs'], 'readwrite', (store) => {
        store('runs').delete(id)

        return null
    })
}

export async function listPendingRuns(): Promise<readonly PendingRun[]> {
    if (!hasLocalDb()) return [...memory.values()]

    return (
        (await withStores<PendingRun[]>(['runs'], 'readonly', (store) => store('runs').getAll())) ??
        []
    )
}
