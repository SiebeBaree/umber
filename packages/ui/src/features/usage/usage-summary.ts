import { costLabel } from '../gallery/cost-label'
import type { UsageRecord } from '../gallery/records'

export type UsagePeriod = '7' | '30' | '365'

/** What the page counts: money, or pictures and clips. */
export type Measure = 'cost' | 'count'

interface Totals {
    count: number
    cost: number
    /** How many of them have no real charge, only an estimate. */
    estimated: number
    unknown: number
}

/** A day, or a month in the year view. */
export interface UsageBucket extends Totals {
    /** What `bucketKey` says of every moment in it. */
    readonly key: string
    readonly date: number
}

function emptyTotals(): Totals {
    return { count: 0, cost: 0, estimated: 0, unknown: 0 }
}

function addRecord(totals: Totals, record: UsageRecord) {
    totals.count += 1
    // What the provider said it charged beats what the catalog expected.
    const cost = record.cost ?? record.estimatedCost
    if (cost == null) totals.unknown += 1
    else totals.cost += cost
    if (cost != null && record.cost === undefined) totals.estimated += 1
}

/** Which bucket a moment falls in. */
export function bucketKey(at: number, period: UsagePeriod): string {
    const date = new Date(at)
    const month = `${date.getFullYear()}-${date.getMonth()}`

    return period === '365' ? month : `${month}-${date.getDate()}`
}

function makeBuckets(start: Date, now: number, period: UsagePeriod) {
    const buckets = new Map<string, UsageBucket>()
    for (const day = new Date(start); day.getTime() <= now; day.setDate(day.getDate() + 1)) {
        const date = day.getTime()
        const key = bucketKey(date, period)
        if (!buckets.has(key)) buckets.set(key, { key, date, ...emptyTotals() })
    }
    return buckets
}

/** Local calendar days, including today. Year view groups by calendar month. */
export function summarizeUsage(
    records: readonly UsageRecord[],
    period: UsagePeriod,
    now = Date.now(),
) {
    const start = new Date(now)
    start.setHours(0, 0, 0, 0)
    start.setDate(start.getDate() - Number(period) + 1)
    const buckets = makeBuckets(start, now, period)
    const models = new Map<string, Totals & { name: string }>()
    const totals = emptyTotals()
    for (const record of records) {
        if (record.createdAt < start.getTime() || record.createdAt > now) continue
        // A run that made nothing is on the list of runs, not in the totals.
        if (record.failure !== undefined) continue
        const bucket = buckets.get(bucketKey(record.createdAt, period))
        if (bucket === undefined) continue
        const model = models.get(record.modelId) ?? { name: record.modelName, ...emptyTotals() }
        addRecord(totals, record)
        addRecord(bucket, record)
        addRecord(model, record)
        models.set(record.modelId, model)
    }
    return {
        ...totals,
        buckets: [...buckets.values()],
        models: [...models.entries()],
    }
}

export type UsageSummary = ReturnType<typeof summarizeUsage>

/** A sum is an estimate as soon as part of it is. Costs nobody knows are not in it. */
export function totalCostLabel({ cost, count, estimated, unknown }: Totals): string {
    if (count > 0 && unknown === count) return 'Unknown'
    return costLabel({ cost: estimated > 0 ? undefined : cost, estimatedCost: cost }) ?? ''
}
