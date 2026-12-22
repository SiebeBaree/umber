import { isImageModel, type AspectRatio, type Offer } from '../create/catalog'
import { estimateCost } from '../create/pricing'
import type { ModeSettings } from '../create/settings/schema'
import type { Creation } from '../gallery/records'

/**
 * What one run is: the request that started it, and whatever became of it.
 * Runs are independent, so everything a job needs to render and to be stored
 * is captured here at the moment it starts.
 */

/**
 * Which page started a run and shows its results. Create's stage shows its own
 * runs; Templates shows its photos itself, so its runs never reach the stage.
 */
type JobOrigin = 'create' | 'templates'

interface JobBase {
    readonly origin: JobOrigin
    readonly parentId?: string | undefined
    readonly rootId?: string | undefined
    readonly version?: number | undefined
    /** Shared by the runs of one comparison: one prompt sent to several models. */
    readonly compareId?: string | undefined
    /** Estimate captured at generation time, in USD. Null means unknown. */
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
    /** Unset on a clip picked up after a restart: nobody knows how long it was really worked on. */
    readonly startedAt?: number | undefined
}

/**
 * A run is either working or finished. There is no failed state: a run that
 * made nothing leaves the stage and says why in a notification instead, since
 * a card of apology sitting where the pictures should be is the one thing the
 * stage cannot spend its space on.
 */
export type GenerationJob =
    | (JobBase & {
          readonly status: 'running'
          /** The provider has the job and its ticket is written down, so quitting loses nothing. */
          readonly resumable?: boolean
      })
    | (JobBase & {
          readonly status: 'done'
          /**
           * What actually landed, which may be fewer than `count` asked for.
           * The store owns their object URLs and revokes them.
           */
          readonly outputs: readonly Creation[]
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

/** An offer plus what to make with it. Spread the offer in: `start({ ...offer, prompt })`. */
export interface StartInput extends Offer, RunFiles {
    /** Defaults to Create, which is where every run came from before Templates. */
    readonly origin?: JobOrigin
    readonly parentId?: string
    readonly rootId?: string
    readonly version?: number
    readonly compareId?: string
    readonly prompt: string
    readonly settings: ModeSettings
}

export function newJob(input: StartInput): RunningJob {
    const image = isImageModel(input.model)

    return {
        id: crypto.randomUUID(),
        origin: input.origin ?? 'create',
        parentId: input.parentId,
        rootId: input.rootId,
        version: input.version,
        compareId: input.compareId,
        estimatedCost: estimateCost(
            input.model,
            { ...input.settings, outputCount: 1 },
            input.references.length + (input.firstFrame === undefined ? 0 : 1),
        ),
        kind: input.model.kind,
        prompt: input.prompt,
        providerId: input.model.provider,
        via: input.via,
        listingId: input.listingId,
        modelId: input.model.id,
        modelName: input.model.name,
        ratio: input.settings.aspectRatio as AspectRatio,
        resolution: input.settings.resolution,
        // Only models with tiers price by quality; for the rest the remembered
        // tier is dormant and saying so would be inventing a setting.
        quality: image && input.model.quality !== undefined ? input.settings.quality : '',
        // Video runs render one clip; the count stepper is an image control.
        count: image ? input.settings.outputCount : 1,
        durationSeconds: image ? 0 : input.settings.durationSeconds,
        startedAt: Date.now(),
        status: 'running',
    }
}

/**
 * How many runs the stage keeps. Older finished ones are dropped as new ones
 * arrive — every output is already in the gallery, so nothing is lost, and the
 * files behind the dropped tiles stop costing memory.
 *
 * Comfortably above the number that may run at once, so a batch fired off
 * together is never half-eaten the moment it lands.
 */
const MAX_JOBS_KEPT = 12

/**
 * Trims the stage back to its limit, oldest first. A run still working is
 * never dropped: it has results coming, and its skeletons are the only sign
 * that anything is happening.
 */
export function pruned(jobs: readonly GenerationJob[]): readonly GenerationJob[] {
    if (jobs.length <= MAX_JOBS_KEPT) {
        return jobs
    }

    let toDrop = jobs.length - MAX_JOBS_KEPT

    return jobs.filter((job) => {
        if (toDrop === 0 || job.status === 'running') {
            return true
        }

        toDrop -= 1

        return false
    })
}
