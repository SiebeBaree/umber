import { saveCreations, saveFailure } from '../gallery/creations-db'
import { toCreation, type CreationRecord } from '../gallery/records'
import { runGeneration, type EngineRequest } from './engine'
import { AccessError, GenerationError, LostTouchError, messageOf } from './errors'
import type { FinishedJob, RunFiles, RunningJob } from './job'
import { removePendingRun, savePendingRun } from './pending-runs'

/**
 * One run from end to end: credentials, the provider call, the gallery write,
 * and the object URLs the results are shown through. No component state and no
 * shared state, so any number of these can be in flight together.
 */

type CredentialsOf = (providerId: string) => Promise<Readonly<Record<string, string>> | null>

interface RunResult {
    readonly records: readonly CreationRecord[]
    readonly outcome: FinishedJob
    /** False when the render finished but could not be written to the gallery. */
    readonly persisted: boolean
    /**
     * One sentence per output that was asked for and did not arrive, where at
     * least one did. Empty for a run that delivered everything.
     */
    readonly failures: readonly string[]
    /** How many of those the provider may bill for without having named a price. */
    readonly maybeCharged: number
}

export interface RunInput {
    readonly job: RunningJob
    readonly files: RunFiles
    /** Set on a run picked up after a restart: the provider's id for the job it already has. */
    readonly ticket?: string
    /** Set where that ticket is too old to be asked about again when no clip comes this time. */
    readonly lastTry?: boolean
}

/**
 * One finished output as the gallery stores it. Everything but the file comes
 * from the job, so the record says exactly how the piece was made.
 */
function toRecord(
    job: RunningJob,
    media: Blob,
    { cost, generationMs }: Pick<CreationRecord, 'cost' | 'generationMs'>,
): CreationRecord {
    return {
        id: crypto.randomUUID(),
        parentId: job.parentId,
        rootId: job.rootId,
        version: job.version,
        compareId: job.compareId,
        estimatedCost: job.estimatedCost,
        cost,
        kind: job.kind,
        prompt: job.prompt,
        providerId: job.providerId,
        via: job.via,
        modelId: job.modelId,
        modelName: job.modelName,
        ratio: job.ratio,
        resolution: job.resolution,
        quality: job.quality,
        ...(job.kind === 'video' && job.durationSeconds > 0
            ? { durationSeconds: job.durationSeconds }
            : {}),
        generationMs,
        createdAt: Date.now(),
        image: media,
    }
}

/**
 * Writes the finished files to the gallery and mints the object URLs the tiles
 * are shown through.
 *
 * The clock is read once, the moment the files are in hand, so every output of
 * a run reports the same figure — which is the truth: they rendered together.
 * A failed write must not eat a finished render, so it is reported rather than
 * thrown: the pictures still show, they just won't survive a restart. A run
 * nobody wants any more (Erase all data ran while it rendered) is not written
 * at all, so it can't put part of the gallery back.
 */
async function land(
    job: RunningJob,
    blobs: readonly Blob[],
    charged: number | null,
    wanted: RunEffects['wanted'],
): Promise<Pick<RunResult, 'outcome' | 'persisted' | 'records'>> {
    const generationMs = job.startedAt === undefined ? undefined : Date.now() - job.startedAt
    // The provider's charge is for the run. Its files share it evenly.
    const cost = charged === null ? undefined : charged / blobs.length
    let records: readonly CreationRecord[] = blobs.map((blob) =>
        toRecord(job, blob, { cost, generationMs }),
    )

    let persisted = wanted()
    if (persisted) {
        try {
            records = await saveCreations(records)
        } catch {
            persisted = false
        }
    }

    const { resumable: _resumable, ...made } = job

    return {
        outcome: {
            ...made,
            status: 'done',
            version: records[0]?.version ?? job.version,
            generationMs,
            outputs: records.map((record) => toCreation(record)),
        },
        persisted,
        records,
    }
}

/** The job as an integration reads it. */
function toRequest(
    { files, job, ticket }: RunInput,
    credentials: EngineRequest['credentials'],
): Omit<EngineRequest, 'onAccepted' | 'onAttemptFailed' | 'onCharged'> {
    return {
        mode: job.kind,
        providerId: job.via,
        credentials,
        modelId: job.modelId,
        listingId: job.listingId,
        prompt: job.prompt,
        count: job.count,
        ratio: job.ratio,
        resolution: job.resolution,
        quality: job.quality,
        durationSeconds: job.durationSeconds,
        references: files.references,
        firstFrame: files.firstFrame,
        lastFrame: files.lastFrame,
        ticket,
    }
}

async function performRun(
    input: RunInput,
    credentialsOf: CredentialsOf,
    {
        onAccepted,
        wanted,
    }: Required<Pick<EngineRequest, 'onAccepted'>> & Pick<RunEffects, 'wanted'>,
): Promise<RunResult> {
    const { job } = input
    const credentials = await credentialsOf(job.via)

    if (credentials === null) {
        throw new AccessError('No key is connected for this provider. Add one in Settings.')
    }

    // One image of several failing is not the run failing. The ones that landed
    // are still wanted; what the rest hit is collected here and told separately.
    const failures: string[] = []
    let maybeCharged = 0
    let charged: number | null = null

    const blobs = await runGeneration({
        ...toRequest(input, credentials),
        onAttemptFailed: (message, mayBill) => {
            failures.push(message)
            maybeCharged += mayBill === 'maybe' ? 1 : 0
        },
        onCharged: (usd) => {
            charged = (charged ?? 0) + usd
            onAccepted()
        },
        onAccepted,
    })

    if (blobs.length === 0) {
        throw new GenerationError(`${job.modelName} sent nothing back. Try again.`)
    }

    // Providers that render every image in one call can quietly come back with
    // fewer than were asked for, and say nothing about it. The gap is the only
    // evidence, so it is what gets reported.
    if (blobs.length < job.count && failures.length === 0) {
        failures.push(`${job.modelName} sent back fewer images than you asked for.`)
    }

    return { ...(await land(job, blobs, charged, wanted)), failures, maybeCharged }
}

interface RunEffects {
    /** The provider took the job and its ticket is stored, so a restart can pick it up. */
    readonly accepted: (ticket: string) => void
    /** The run landed. Its object URLs belong to the store from here. */
    readonly settle: (result: RunResult) => void
    /** The run made nothing at all, for this reason. */
    readonly fail: (reason: string) => void
    /** The results are in the gallery, exactly as given here. */
    readonly onPersisted: (records: readonly CreationRecord[]) => void
    /** Whether the run still has somewhere to land. Checked right before anything about it is stored. */
    readonly wanted: () => boolean
}

/** Bookkeeping that must never turn a finished render into a failed one. */
function quietly(work: Promise<unknown>): void {
    void work.catch(() => null)
}

/** Quitting is only safe once the ticket is really written down, so that is when it counts. */
async function keepTicket(
    job: RunningJob,
    ticket: string,
    { accepted, wanted }: Pick<RunEffects, 'accepted' | 'wanted'>,
): Promise<void> {
    if (wanted()) {
        await savePendingRun({ id: job.id, job, ticket })
        accepted(ticket)
    }
}

/** A run that made nothing: why, and whether the provider may bill for it all the same. */
interface RunFailure {
    readonly error: string
    readonly charged: 'no' | 'maybe'
}

/**
 * Writes down a run that made nothing, and returns what to tell its owner.
 * `kept` is whether its ticket stays, because the provider may still be working on it.
 */
function recordFailure(
    job: RunningJob,
    error: unknown,
    { charged, kept }: Pick<RunFailure, 'charged'> & { readonly kept: boolean },
): string {
    const reason = messageOf(error)

    // Asked for again when its key comes back or the next time Umber starts.
    if (kept) {
        return `${reason} Umber looks for the clip again when you reopen it.`
    }

    const { id, modelId, modelName, via } = job
    const failure = { reason, charged }
    quietly(removePendingRun(id))
    quietly(saveFailure({ id, modelId, modelName, via, createdAt: Date.now(), failure }))

    return reason
}

/** Runs the job and routes its outcome back into whatever state owns it. */
export async function launchRun(
    input: RunInput,
    credentialsOf: CredentialsOf,
    effects: RunEffects,
): Promise<RunResult | RunFailure> {
    const { job, lastTry = false } = input
    let { ticket } = input
    let taken = ticket !== undefined

    try {
        const result = await performRun(input, credentialsOf, {
            wanted: effects.wanted,
            onAccepted: (given) => {
                taken = true
                if (given !== undefined) {
                    ticket = given
                    quietly(keepTicket(job, given, effects))
                }
            },
        })
        const { persisted, records } = result

        if (persisted) {
            effects.onPersisted(records)
        }

        // Last, so a crash in between finds the clip again rather than losing it. One
        // the gallery could not take keeps its ticket, to be asked for at the next start.
        if (persisted || !effects.wanted()) {
            quietly(removePendingRun(job.id))
        }

        effects.settle(result)
        return result
    } catch (error: unknown) {
        const lost = error instanceof LostTouchError
        const kept = ticket !== undefined && !lastTry && (lost || error instanceof AccessError)
        // Nobody can tell when the connection drops halfway.
        const charged = taken || lost ? 'maybe' : 'no'
        const reason = effects.wanted()
            ? recordFailure(job, error, { charged, kept })
            : messageOf(error)
        effects.fail(reason)
        return { error: reason, charged }
    }
}
