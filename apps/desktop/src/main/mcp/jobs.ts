import { randomUUID } from 'node:crypto'

import {
    AgentError,
    type GenerationRequest,
    type McpAction,
    type McpCalls,
    type McpSettings,
    type MediaKind,
} from '@umber/ui/mcp'

import type { CreationFiles } from './files'
import { requireAllowed } from './preferences'
import type { SpendLedger } from './spend'

/** Runs one call in the renderer. Rejects with an `AgentError` when Umber refuses it. */
export type Dispatch = <Action extends McpAction>(
    action: Action,
    input: McpCalls[Action]['input'],
) => Promise<McpCalls[Action]['output']>

export interface JobsOptions {
    readonly dispatch: Dispatch
    readonly ledger: SpendLedger
    readonly files: CreationFiles
    readonly settings: () => McpSettings
    /** Called once a generation settles and its spend is counted. */
    readonly settled: () => void
}

interface Job {
    readonly id: string
    readonly kind: MediaKind
    /** What the agent reads once the job settles. Undefined while it runs. */
    outcome?: { readonly status: 'succeeded' | 'failed'; readonly [detail: string]: unknown }
    /** Resolves when the job settles, whichever way it went. */
    done: Promise<void>
}

/** Below the 60 seconds after which Codex and Claude Code give up on a tool call. */
const WAIT = 45_000

/** Bounded metadata only in normal use. No worker, queue or polling timer. */
export class GenerationJobs {
    private readonly jobs = new Map<string, Job>()
    /** One image and one video generation may run side by side. */
    private readonly active = new Map<MediaKind, Job>()
    private admission: Promise<unknown> = Promise.resolve()

    constructor(private readonly options: JobsOptions) {}

    /**
     * Admissions run one at a time: each prices its request, then holds that
     * estimate against the spending limits, so two submissions can never both
     * squeeze under the same limit.
     */
    submit(request: GenerationRequest) {
        const result = this.admission.then(() => this.admit(request))
        this.admission = result.catch(() => null)
        return result
    }

    /** Answers as soon as the job settles, or with `running` after `timeout`. */
    async wait(id: string, timeout = WAIT) {
        const job = this.jobs.get(id)
        if (job === undefined)
            throw new AgentError(
                'No job with this id since Umber last started. Look in the Umber gallery before generating again, because the provider may have charged for it.',
            )
        let timer: ReturnType<typeof setTimeout> | undefined
        await Promise.race([
            job.done,
            new Promise((resolve) => {
                timer = setTimeout(resolve, timeout)
            }),
        ])
        clearTimeout(timer)
        return this.describe(job)
    }

    get busy(): boolean {
        return this.active.size > 0
    }

    clear(): void {
        this.jobs.clear()
    }

    private async admit(request: GenerationRequest) {
        const { kind } = request
        const running = this.active.get(kind)
        if (running !== undefined)
            throw new AgentError(
                `Umber runs one ${kind} generation for agents at a time. Job ${running.id} is still running. Wait for it with wait_for_generation, then submit this one.`,
            )
        // Validation failures answer here, before any job exists or any provider is called.
        const { estimatedTotalCost } = await this.options.dispatch('estimate', request)
        // The user may have turned this off, or erased everything, during the estimate.
        const settings = this.options.settings()
        requireAllowed(settings, kind)
        const release = this.options.ledger.reserve(settings.limits, estimatedTotalCost)
        this.evictOverflow()
        const job: Job = { id: randomUUID(), kind, done: Promise.resolve() }
        this.jobs.set(job.id, job)
        this.active.set(kind, job)
        job.done = this.run(job, request, estimatedTotalCost, release)
        return { ...this.describe(job), estimatedTotalCost }
    }

    /**
     * Keeps the map at its 32-job cap by dropping the oldest settled jobs.
     * Running jobs are never evicted: admission allows at most one active
     * generation per kind (two kinds), so with 32 slots a settled job always
     * exists to make room. If that invariant were ever violated, the loop
     * gives up rather than spin with nothing left to delete.
     */
    private evictOverflow(): void {
        while (this.jobs.size >= 32) {
            const oldestSettled = [...this.jobs.values()].find((job) => job.outcome !== undefined)
            if (oldestSettled === undefined) break
            this.jobs.delete(oldestSettled.id)
        }
    }

    private describe({ id, kind, outcome }: Job) {
        return { jobId: id, kind, ...(outcome ?? { status: 'running' as const }) }
    }

    private async run(
        job: Job,
        request: GenerationRequest,
        cost: number | null,
        release: () => void,
    ): Promise<void> {
        // Anything but a refusal may still have been charged, so it counts the estimate.
        let spent = cost ?? 0
        try {
            const { details, outputs, ...costs } = await this.options.dispatch('generate', request)
            spent = costs.estimatedTotalCost ?? 0
            job.outcome = {
                status: 'succeeded',
                ...details,
                ...costs,
                outputs: await Promise.all(outputs.map((file) => this.options.files.save(file))),
            }
        } catch (error: unknown) {
            const refused = error instanceof AgentError
            if (refused) spent = 0
            job.outcome = {
                status: 'failed',
                error: refused
                    ? error.message
                    : 'Umber lost track of this generation, and the provider may have charged for it. Look in the Umber gallery before generating again.',
            }
        } finally {
            // Count before releasing the hold, so the spend is never briefly invisible.
            void this.options.ledger.record(spent).catch(() => null)
            release()
            this.active.delete(job.kind)
            this.options.settled()
        }
    }
}
