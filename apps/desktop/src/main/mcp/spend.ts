import { readFile } from 'node:fs/promises'

import { AgentError, type LimitPeriod, type LimitUsage, type SpendingLimit } from '@umber/ui/mcp'

import { writeJson } from './preferences'

const DAY = 86_400_000
/** The longest rolling window on offer. Older entries only matter to the all-time total. */
const RETAINED = 30 * DAY

interface Entry {
    readonly at: number
    readonly usd: number
}

interface Ledger {
    readonly allTime: number
    readonly entries: readonly Entry[]
}

const EMPTY: Ledger = { allTime: 0, entries: [] }

/** What a job counts for until it has settled. */
export interface Hold {
    readonly usd: number
    /** When it started. A job in the queue has its place under a limit, but nothing is spent yet. */
    at?: number
}

function isEntry(value: unknown): value is Entry {
    return (
        typeof value === 'object' &&
        value !== null &&
        'at' in value &&
        'usd' in value &&
        typeof value.at === 'number' &&
        typeof value.usd === 'number'
    )
}

function parseLedger(value: unknown): Ledger {
    if (
        typeof value === 'object' &&
        value !== null &&
        'allTime' in value &&
        'entries' in value &&
        typeof value.allTime === 'number' &&
        Array.isArray(value.entries)
    ) {
        return { allTime: value.allTime, entries: value.entries.filter(isEntry) }
    }
    return EMPTY
}

export function money(amount: number): string {
    return amount > 0 && amount < 0.005 ? 'less than $0.01' : `$${amount.toFixed(2)}`
}

/** The costs together, or null when one of them is unknown. */
export function totalOf(costs: readonly (number | null)[]): number | null {
    return costs.reduce<number | null>(
        (sum, cost) => (sum === null || cost === null ? null : sum + cost),
        0,
    )
}

/** A tenth of a cent of slack absorbs floating point sums. */
export const SLACK = 0.001

function periodText(days: LimitPeriod): string {
    if (days === null) return 'in total'
    return days === 1 ? 'per day' : `every ${days} days`
}

/**
 * Estimated USD that agent generations cost, kept by the main process rather
 * than the gallery's usage history so deleting creations cannot reset a limit.
 * A job counts at its estimate from the moment it starts and at what it cost
 * once it has settled. The file says the same at any time, so a clip that is
 * rendering while Umber quits or crashes stays counted.
 */
export class SpendLedger {
    private readonly holds = new Set<Hold>()
    private writes: Promise<unknown> = Promise.resolve()

    private constructor(
        private readonly path: string,
        private settled: Ledger,
    ) {}

    static async open(path: string): Promise<SpendLedger> {
        try {
            return new SpendLedger(path, parseLedger(JSON.parse(await readFile(path, 'utf8'))))
        } catch {
            return new SpendLedger(path, EMPTY)
        }
    }

    /** What settled, and what is running. */
    private get ledger(): Ledger {
        const running = [...this.holds].flatMap(({ at, usd }) =>
            at === undefined ? [] : [{ at, usd }],
        )
        return {
            allTime: running.reduce((sum, { usd }) => sum + usd, this.settled.allTime),
            entries: [...this.settled.entries, ...running],
        }
    }

    /** What the jobs that have not started yet will add. */
    private get queued(): number {
        return [...this.holds].reduce((sum, { at, usd }) => (at === undefined ? sum + usd : sum), 0)
    }

    spent(days: LimitPeriod, now = Date.now()): number {
        const { allTime, entries } = this.ledger
        if (days === null) return allTime
        const since = now - days * DAY
        return entries.reduce((sum, entry) => (entry.at > since ? sum + entry.usd : sum), 0)
    }

    /** What agents spent in the last day, plus what they are already allowed to spend. */
    today(): number {
        return this.spent(1) + this.queued
    }

    usage(limits: readonly SpendingLimit[]): readonly LimitUsage[] {
        return limits.map(({ days, usd }) => ({ usd, days, spent: this.spent(days) }))
    }

    /** What an agent can still spend under each limit, counting everything it has open. */
    remaining(limits: readonly SpendingLimit[]) {
        return this.usage(limits).map(({ days, spent, usd }) => ({
            usd,
            days,
            spent,
            remaining: Math.max(0, usd - spent - this.queued),
        }))
    }

    /**
     * Holds `cost` against every limit, or throws an error naming the limit it
     * would pass. An unknown cost cannot be checked, so it is refused whenever
     * any limit exists.
     */
    reserve(limits: readonly SpendingLimit[], cost: number | null): Hold {
        if (limits.length > 0 && cost === null)
            throw new AgentError(
                'This request has no cost estimate, so it cannot run while a spending limit is set.',
            )
        const amount = cost ?? 0
        for (const limit of this.remaining(limits)) {
            if (amount > limit.remaining + SLACK)
                throw new AgentError(
                    `This request costs about ${money(amount)}. Your limit of ${money(limit.usd)} ${periodText(limit.days)} has ${money(limit.remaining)} left.`,
                )
        }
        const hold: Hold = { usd: amount }
        this.holds.add(hold)
        return hold
    }

    /** Gives back what a job that never started was holding. */
    release(hold: Hold): void {
        this.holds.delete(hold)
    }

    /** Counts the estimate as spent. Memory updates at once, and it resolves when the file has it too. */
    start(hold: Hold): Promise<void> {
        hold.at = Date.now()
        return this.persist()
    }

    /** Puts what a job really cost in place of its estimate. */
    settle(hold: Hold, spent: number, now = Date.now()): Promise<void> {
        this.holds.delete(hold)
        if (spent > 0)
            this.settled = {
                allTime: this.settled.allTime + spent,
                entries: [
                    ...this.settled.entries.filter((entry) => entry.at > now - RETAINED),
                    { at: now, usd: spent },
                ],
            }
        return this.persist()
    }

    clear(): Promise<void> {
        this.settled = EMPTY
        return this.persist()
    }

    private persist(): Promise<void> {
        const snapshot = this.ledger
        const write = this.writes.then(() => writeJson(this.path, snapshot))
        this.writes = write.catch(() => null)
        return write
    }
}
