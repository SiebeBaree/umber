import type { AnsweredQuestion, McpSettings, SpendAnswer, SpendQuestion } from '@umber/ui/mcp'

import { money, SLACK, totalOf, type SpendLedger } from './spend'

/** Above this many USD waiting and running together, the person has to say yes first. */
const ASK_ABOVE = 1
/** No answer in this long means no. It starts again when the question changes. */
const PATIENCE = 5 * 60_000

/** What came back: a yes, a no, or nobody there to say either. */
export type Verdict = 'yes' | 'no' | 'silence'

/** One job as the question describes it. */
export interface Ask {
    readonly id: string
    readonly agent: string
    readonly cost: number | null
    readonly images: number
    readonly videos: number
    readonly models: readonly string[]
}

interface Waiting extends Ask {
    readonly decide: (verdict: Verdict) => void
}

export interface ApprovalsOptions {
    readonly ledger: SpendLedger
    readonly settings: () => McpSettings
    /** Called whenever the question on screen should be a different one. */
    readonly updated: () => void
}

function counted(amount: number, name: string): string {
    return `${amount} ${name}${amount === 1 ? '' : 's'}`
}

function listed(names: readonly string[]): string {
    return names.length < 2
        ? names.join('')
        : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

/** "24 images, Nano Banana 3" */
function detailOf(asks: readonly Ask[]): string {
    const images = asks.reduce((total, ask) => total + ask.images, 0)
    const videos = asks.reduce((total, ask) => total + ask.videos, 0)
    const media = [
        ...(images > 0 ? [counted(images, 'image')] : []),
        ...(videos > 0 ? [counted(videos, 'video')] : []),
    ]
    const models = [...new Set(asks.flatMap((ask) => ask.models))]
    return `${listed(media)}, ${models.length > 4 ? counted(models.length, 'model') : listed(models)}`
}

/** The end of the local day, which is when "today" is over. */
function midnight(): number {
    const date = new Date()
    date.setHours(24, 0, 0, 0)
    return date.getTime()
}

/**
 * Asks the person in Umber before an agent spends more than a dollar at once.
 * The agent cannot see or answer the question. Everything one agent is waiting
 * for is one question, so a batch of twenty jobs is asked about once.
 */
export class Approvals {
    private waiting: readonly Waiting[] = []
    private timer: ReturnType<typeof setTimeout> | undefined
    /** Per agent, how much agents may spend today before it has to ask again. */
    private readonly grants = new Map<string, { readonly usd: number; readonly until: number }>()
    /** Agents that were told no. They ask about everything until the next yes. */
    private readonly refused = new Set<string>()

    constructor(private readonly options: ApprovalsOptions) {}

    /**
     * Whether `agent` has to wait for a yes. `costs` is all it has open that nobody
     * said yes to, the new job included, whose cost the ledger already holds.
     */
    needed(agent: string, costs: readonly (number | null)[]): boolean {
        const total = totalOf(costs)
        if (total === null || this.refused.has(agent)) return true
        const grant = this.grants.get(agent)
        const granted =
            grant !== undefined &&
            Date.now() < grant.until &&
            this.options.ledger.today() <= grant.usd + SLACK
        return total > ASK_ABOVE && !granted
    }

    ask(ask: Ask): Promise<Verdict> {
        return new Promise((resolve) => {
            this.waiting = [...this.waiting, { ...ask, decide: resolve }]
            this.refresh()
        })
    }

    /** One agent at a time, with everything it is waiting for. */
    get question(): SpendQuestion | null {
        const [first, ...rest] = this.waiting
        if (first === undefined) return null
        const others = rest.filter((ask) => ask.agent === first.agent)
        const asks = [first, ...others]
        const usd = totalOf(asks.map((ask) => ask.cost))
        return {
            jobs: [first.id, ...others.map((ask) => ask.id)],
            title: `${first.agent} wants to spend ${usd === null ? 'an unknown amount' : money(usd)}`,
            detail: detailOf(asks),
            untilUsd: this.untilUsd(),
        }
    }

    /** Settles the jobs that were on screen. One that joined since is asked about again. */
    answer({ jobs, untilUsd }: AnsweredQuestion, answer: SpendAnswer): void {
        const agent = this.waiting.find((ask) => jobs.includes(ask.id))?.agent
        if (agent === undefined) return
        if (answer === 'today') this.grants.set(agent, { usd: untilUsd, until: midnight() })
        this.close(agent, jobs, answer === 'no' ? 'no' : 'yes')
    }

    clear(): void {
        this.grants.clear()
        this.refused.clear()
    }

    /** The person's own daily limit, or without one the next multiple of five dollars. */
    private untilUsd(): number {
        const daily = this.options.settings().limits.find((limit) => limit.days === 1)
        return daily?.usd ?? Math.max(1, Math.ceil((this.options.ledger.today() - SLACK) / 5)) * 5
    }

    private close(agent: string, jobs: readonly string[], verdict: Verdict): void {
        if (verdict === 'yes') this.refused.delete(agent)
        else this.refused.add(agent)
        const decided = this.waiting.filter((ask) => jobs.includes(ask.id))
        this.waiting = this.waiting.filter((ask) => !jobs.includes(ask.id))
        for (const ask of decided) ask.decide(verdict)
        this.refresh()
    }

    private refresh(): void {
        clearTimeout(this.timer)
        const [first] = this.waiting
        const { question } = this
        if (first !== undefined && question !== null)
            this.timer = setTimeout(
                () => this.close(first.agent, question.jobs, 'silence'),
                PATIENCE,
            )
        this.options.updated()
    }
}
