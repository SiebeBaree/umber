import type { UsageRecord } from '../gallery/creations-db'

/** Files of one run are saved together, so their rows are never further apart than this. */
const SAVED_TOGETHER_MS = 1000

/**
 * What the rows of one run have in common. A run that failed has only the one row,
 * and so has a clip without a time, which was picked up after a restart.
 */
function runKey({ failure, generationMs, id, modelId, via }: UsageRecord): string {
    return failure !== undefined || generationMs === undefined
        ? id
        : `${modelId} ${via} ${generationMs}`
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
    const places = new Map<string, number>()

    for (const record of records.toSorted((a, b) => b.createdAt - a.createdAt)) {
        const place = places.get(runKey(record)) ?? runs.length
        const run = runs[place]

        if (run !== undefined && run.createdAt - record.createdAt < SAVED_TOGETHER_MS) {
            runs[place] = {
                ...run,
                cost: sum(run.cost, record.cost),
                estimatedCost: sum(run.estimatedCost, record.estimatedCost),
            }
        } else {
            places.set(runKey(record), runs.length)
            runs.push(record)
        }
    }

    return runs
}
