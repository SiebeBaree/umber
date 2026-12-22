import type { UsageRecord } from '../gallery/creations-db'

/** Files of one run are saved together, so their rows are never further apart than this. */
const SAVED_TOGETHER_MS = 1000

function sameRun(run: UsageRecord, record: UsageRecord): boolean {
    return (
        run.failure === undefined &&
        record.failure === undefined &&
        run.modelId === record.modelId &&
        run.via === record.via &&
        run.generationMs === record.generationMs &&
        run.createdAt - record.createdAt < SAVED_TOGETHER_MS
    )
}

/** An amount nobody knows makes the sum unknown too. */
function sum(a: number | null | undefined, b: number | null | undefined): number | undefined {
    return a == null || b == null ? undefined : a + b
}

/**
 * The runs behind the rows, newest first. A run that made several files has a row
 * for each, with that file's share of the cost, and is put together again here.
 */
export function runsOf(records: readonly UsageRecord[]): readonly UsageRecord[] {
    const runs: UsageRecord[] = []

    for (const record of records.toSorted((a, b) => b.createdAt - a.createdAt)) {
        const run = runs.at(-1)

        if (run !== undefined && sameRun(run, record)) {
            runs[runs.length - 1] = {
                ...run,
                cost: sum(run.cost, record.cost),
                estimatedCost: sum(run.estimatedCost, record.estimatedCost),
            }
        } else {
            runs.push(record)
        }
    }

    return runs
}
