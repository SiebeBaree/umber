import { randomUUID } from 'node:crypto'
import { once } from 'node:events'

import { AgentError, type GenerationRequest, type McpSettings, type MediaKind } from '@umber/ui/mcp'

import { Approvals, type Verdict } from './approvals'
import type { CreationFiles } from './files'
import { LOST, make, type Dispatch, type Made, type Outcome, type PricedRequest } from './make'
import { requireAllowed } from './preferences'
import { resolveSaveTo } from './save-to'
import { totalOf, type Hold, type SpendLedger } from './spend'

export interface JobsOptions {
    readonly dispatch: Dispatch
    readonly ledger: SpendLedger
    readonly files: CreationFiles
    readonly settings: () => McpSettings
    /** Called when what agents spent changed, and when the question for the person did. */
    readonly updated: () => void
}

/** What an agent asks for in one go. */
export interface Submission {
    /** The app that asks, as the person knows it. */
    readonly agent: string
    readonly kind: MediaKind
    /** One, or one per model of a comparison. */
    readonly requests: readonly GenerationRequest[]
    readonly saveTo?: string | undefined
}

interface PricedSubmission extends Omit<Submission, 'requests'> {
    readonly cost: number | null
    /** One per model. Emptied once the job settles, because reference images are large. */
    parts: readonly (PricedRequest & { readonly modelName: string })[]
}

interface Job extends PricedSubmission {
    readonly id: string
    /** `asking` waits for the person, `waiting` for its turn. Agents read both as queued. */
    state: 'asking' | 'waiting' | 'running' | 'settled'
    /** The person said yes, so it no longer adds up towards the next question. */
    approved: boolean
    /** Its place under the spending limits. */
    hold: Hold
    outcome?: Outcome
}

/** Below the 60 seconds after which Codex and Claude Code give up on a tool call. */
const WAIT = 45_000
/** How many jobs of a kind run side by side. The rest wait their turn. */
const AT_ONCE = 3
/** Waiting and running together. Each one holds its reference images in memory. */
const MAX_OPEN = 50
/** Jobs an agent can still ask about. More than may be open, so there is always one to forget. */
const MAX_KEPT = 100

const REFUSALS: Readonly<Record<Exclude<Verdict, 'yes'>, string>> = {
    no: 'The user said no to this in Umber. Do not submit it again unless they ask for it.',
    silence:
        'Nobody answered Umber within 5 minutes, so nothing was made or charged. Tell the user, and submit again when they are ready.',
}

const ASKING = 'Umber is asking the user whether this may be spent. Tell them to answer in Umber.'

/** Everything agents asked for this session: priced, held to the limits, asked about and queued. */
export class GenerationJobs {
    readonly approvals: Approvals
    private readonly jobs = new Map<string, Job>()
    /** Has an event named after each job that settles, whichever way it went. */
    private readonly settled = new EventTarget()
    private admission: Promise<unknown> = Promise.resolve()

    constructor(private readonly options: JobsOptions) {
        this.approvals = new Approvals(options)
    }

    /**
     * Admissions run one at a time: each prices its request, then holds that
     * estimate against the spending limits, so two submissions can never both
     * squeeze under the same limit.
     */
    submit(submission: Submission) {
        const result = this.admission.then(() => this.admit(submission))
        this.admission = result.catch(() => null)
        return result
    }

    /** Answers as soon as the job settles, or with where it is after `timeout`. */
    async wait(id: string, timeout = WAIT) {
        const job = this.jobs.get(id)
        if (job === undefined)
            throw new AgentError(
                'No job with this id since Umber last started. Look in the Umber gallery before generating again, because the provider may have charged for it.',
            )
        if (job.state !== 'settled') {
            const signal = AbortSignal.timeout(timeout)
            await once(this.settled, id, { signal }).catch(() => null)
        }
        return this.describe(job)
    }

    /** Whether anything is waiting or running. */
    get busy(): boolean {
        return this.open().length > 0
    }

    clear(): void {
        this.jobs.clear()
        this.approvals.clear()
    }

    private open(): readonly Job[] {
        return [...this.jobs.values()].filter((job) => job.state !== 'settled')
    }

    /** Everything that can be refused is refused here, before any provider is called. */
    private async admit({ agent, kind, requests, saveTo }: Submission) {
        if (this.open().length >= MAX_OPEN)
            throw new AgentError(
                `Umber already has ${MAX_OPEN} jobs waiting or running. Wait for one with wait_for_generation, then submit this one.`,
            )
        if (saveTo !== undefined) await resolveSaveTo(saveTo, kind)
        const parts = await Promise.all(requests.map((request) => this.price(request)))
        const cost = totalOf(parts.map((part) => part.cost))
        // The user may have turned this off, or erased everything, during the estimate.
        const settings = this.options.settings()
        requireAllowed(settings, kind)
        const hold = this.options.ledger.reserve(settings.limits, cost)
        const job = this.add({ agent, saveTo, kind, parts, cost }, hold)
        const unapproved = this.open().filter((open) => open.agent === agent && !open.approved)
        const costs = unapproved.map((open) => open.cost)
        if (this.approvals.needed(agent, costs)) void this.askFirst(job)
        else this.startNext()
        return { ...this.describe(job), estimatedTotalCost: cost }
    }

    private async price(request: GenerationRequest) {
        const estimate = await this.options.dispatch('estimate', request)
        const { connected, estimatedTotalCost: cost, modelName } = estimate
        if (!connected)
            throw new AgentError(
                `No key in Umber sells ${modelName}. Pick a connected model from list_models, or ask the user to add a key in Umber Settings.`,
            )
        return { request, modelName, cost }
    }

    /** Files the job, and forgets the oldest settled one when there are too many. */
    private add(submission: PricedSubmission, hold: Hold): Job {
        const settled = [...this.jobs.values()].filter((job) => job.state === 'settled')
        for (const { id } of settled.slice(0, Math.max(0, this.jobs.size + 1 - MAX_KEPT)))
            this.jobs.delete(id)
        const job: Job = {
            ...submission,
            id: randomUUID(),
            state: 'waiting',
            approved: false,
            hold,
        }
        this.jobs.set(job.id, job)
        return job
    }

    private describe({ id, kind, outcome, state }: Job) {
        if (outcome !== undefined) return { jobId: id, kind, ...outcome }
        if (state === 'running') return { jobId: id, kind, status: 'running' as const }
        const queued = { jobId: id, kind, status: 'queued' as const }
        return state === 'asking' ? { ...queued, note: ASKING } : queued
    }

    private async askFirst(job: Job): Promise<void> {
        job.state = 'asking'
        const { agent, cost, id, parts } = job
        const count = (kind: MediaKind) =>
            parts.reduce((sum, { request }) => {
                if (request.kind !== kind) return sum
                return sum + (request.kind === 'image' ? request.count : 1)
            }, 0)
        const verdict = await this.approvals.ask({
            id,
            agent,
            cost,
            images: count('image'),
            videos: count('video'),
            models: parts.map((part) => part.modelName),
        })
        if (verdict !== 'yes') {
            this.settle(job, { outcome: { status: 'failed', error: REFUSALS[verdict] }, spent: 0 })
            return
        }
        job.state = 'waiting'
        // The yes also covers what this agent already had going, so the count starts over.
        for (const open of this.open())
            if (open.agent === agent && open.state !== 'asking') open.approved = true
        this.startNext()
    }

    /** Starts whatever has a free place, in the order it came in. */
    private startNext(): void {
        for (const job of this.open()) {
            const running = this.open().filter(
                (open) => open.state === 'running' && open.kind === job.kind,
            )
            if (job.state === 'waiting' && running.length < AT_ONCE) this.start(job)
        }
    }

    /**
     * Checks the settings and the limits once more, since a job can have waited for
     * a while: turning agents off or lowering a limit also stops what is queued.
     */
    private start(job: Job): void {
        const { ledger, settings } = this.options
        ledger.release(job.hold)
        try {
            requireAllowed(settings(), job.kind)
            job.hold = ledger.reserve(settings().limits, job.cost)
        } catch (error: unknown) {
            const reason = error instanceof AgentError ? error.message : LOST
            this.settle(job, { outcome: { status: 'failed', error: reason }, spent: 0 })
            return
        }
        job.state = 'running'
        void this.run(job)
        this.options.updated()
    }

    private async run(job: Job): Promise<void> {
        const { dispatch, files, ledger } = this.options
        // Written down before anything is paid, so not even a crash can lose it.
        await ledger.start(job.hold).catch(() => null)
        this.settle(job, await make(job.parts, { dispatch, files, saveTo: job.saveTo }))
    }

    private settle(job: Job, { outcome, spent }: Made): void {
        void this.options.ledger.settle(job.hold, spent).catch(() => null)
        job.state = 'settled'
        job.outcome = outcome
        job.parts = []
        this.settled.dispatchEvent(new Event(job.id))
        this.options.updated()
        this.startNext()
    }
}
