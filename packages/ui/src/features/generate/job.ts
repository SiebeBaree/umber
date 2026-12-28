import { isImageModel, type AspectRatio, type Offer } from '../create/catalog'
import { estimateEach } from '../create/pricing'
import type { RunSettings } from '../create/settings/schema'
import type { Creation } from '../gallery/records'

/**
 * What one run is: the request that started it, and whatever became of it.
 * Runs are independent, so everything a job needs to render and to be stored
 * is captured here at the moment it starts.
 */

interface JobBase {
    /** Shared by everything one press of send started: several models each get a job of their own. */
    readonly runId: string
    readonly parentId?: string | undefined
    readonly rootId?: string | undefined
    readonly version?: number | undefined
    /** Estimate per output, captured at generation time, in USD. Null means unknown. */
    readonly estimatedCost?: number | null | undefined

    readonly id: string
    /** What the run makes; decides how its tiles render and store. */
    readonly kind: 'image' | 'video'
    readonly prompt: string
    /** Who made the model. */
    readonly providerId: string
    /** Whose key pays, which differs from the maker when a run goes through OpenRouter or Runway. */
    readonly via: string
    /** What that seller calls the model, when it is not the maker. */
    readonly listingId?: string | undefined
    readonly modelId: string
    readonly modelName: string
    readonly ratio: AspectRatio
    readonly resolution: string
    readonly quality: string
    /** How many outputs the run was asked for; sizes the skeleton grid. */
    readonly count: number
    /** Clip length in seconds; zero for images or a model-selected duration. */
    readonly durationSeconds: number
    /** When it was asked for, which is its place in the gallery from the start. */
    readonly askedAt: number
    /** Unset on a clip picked up after a restart: nobody knows how long it was really worked on. */
    readonly startedAt?: number | undefined
    /** The provider has the job and its ticket is written down, so quitting loses nothing. */
    readonly resumable?: boolean | undefined
}

/**
 * A job is either working or finished. There is no failed state: one that made
 * nothing leaves the list and says why in a notice instead.
 */
export type GenerationJob =
    | (JobBase & {
          readonly status: 'running'
      })
    | (JobBase & {
          readonly status: 'done'
          /** What actually landed, which may be fewer than `count` asked for. */
          readonly outputs: readonly Creation[]
          /** False when it could not be written to the gallery, so this job has the only copy. */
          readonly isStored: boolean
          /** How long the run took, in milliseconds. Unknown where `startedAt` is. */
          readonly generationMs?: number | undefined
      })

export type RunningJob = Extract<GenerationJob, { readonly status: 'running' }>

/** A run that landed, which is the only shape a finished run can take. */
export type FinishedJob = Extract<GenerationJob, { readonly status: 'done' }>

/** The pictures that go along with a prompt. */
export interface RunFiles {
    readonly references: readonly File[]
    /** The still a video run starts from, where one was attached. */
    readonly firstFrame?: File | undefined
    /** The still a video run renders towards; only models that declare it. */
    readonly lastFrame?: File | undefined
}

/** How many pictures that is, whatever each of them is for. */
export function fileCount({ firstFrame, lastFrame, references }: RunFiles): number {
    return [...references, firstFrame, lastFrame].filter((file) => file !== undefined).length
}

/** An offer plus what to make with it. Spread the offer in: `start({ ...offer, prompt })`. */
export interface StartInput extends Offer, RunFiles {
    /** Left out by whoever starts just one job, which is then a run of its own. */
    readonly runId?: string | undefined
    readonly parentId?: string | undefined
    readonly rootId?: string | undefined
    readonly version?: number | undefined
    /** Left out by whoever asks for it right now. */
    readonly askedAt?: number | undefined
    /** Left out by the app itself. */
    readonly by?: 'agent' | undefined
    readonly prompt: string
    readonly settings: RunSettings
}

/**
 * When each of several things that were asked for at once counts as asked for. The
 * gallery has the newest first, so the next one is a bit older than the one before it.
 */
export function inTurn(askedAt: number, at: number): number {
    return askedAt - at
}

export function newJob(input: StartInput): RunningJob {
    const now = Date.now()
    const image = isImageModel(input.model)

    return {
        id: crypto.randomUUID(),
        runId: input.runId ?? crypto.randomUUID(),
        parentId: input.parentId,
        rootId: input.rootId,
        version: input.version,
        estimatedCost: estimateEach(input.model, input.settings, fileCount(input)),
        kind: input.model.kind,
        prompt: input.prompt,
        providerId: input.model.provider,
        via: input.via,
        listingId: input.listingId,
        modelId: input.model.id,
        modelName: input.model.name,
        ratio: input.settings.aspectRatio,
        resolution: input.settings.resolution,
        // Only models with tiers price by quality; for the rest the remembered
        // tier is dormant and saying so would be inventing a setting.
        quality: image && input.model.quality !== undefined ? input.settings.quality : '',
        // A video run renders one clip. How many is something only images ask for.
        count: image ? input.settings.outputCount : 1,
        durationSeconds: image ? 0 : input.settings.durationSeconds,
        askedAt: input.askedAt ?? now,
        startedAt: now,
        status: 'running',
    }
}

/**
 * How many jobs are kept. Older finished ones are dropped as new ones arrive.
 * What they made is in the gallery, so nothing is lost, and their files stop
 * costing memory.
 *
 * Comfortably above the number that may run at once, so a batch fired off
 * together is never half-eaten the moment it lands.
 */
const MAX_JOBS_KEPT = 12

/**
 * Trims the list back to its limit, oldest first. A job is never dropped while it
 * works, or when the gallery does not have what it made.
 */
export function pruned(jobs: readonly GenerationJob[]): readonly GenerationJob[] {
    if (jobs.length <= MAX_JOBS_KEPT) {
        return jobs
    }

    let toDrop = jobs.length - MAX_JOBS_KEPT

    return jobs.filter((job) => {
        if (toDrop === 0 || job.status === 'running' || !job.isStored) {
            return true
        }

        toDrop -= 1

        return false
    })
}
