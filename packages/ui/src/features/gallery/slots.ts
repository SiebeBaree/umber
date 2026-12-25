import { ratioOf } from '../create/catalog'
import { inTurn, type GenerationJob, type RunningJob } from '../generate/job'
import type { Place } from './justify'
import type { Creation } from './records'
import { firstsOf, rootOf, versionsOf, type Stored } from './versions'

/** One place in a run: a picture, or the spot where one is going to be. */
export type Slot = {
    /** On the page of a run it stays the same when the picture lands. */
    readonly key: string
    /** How wide it is for its height. */
    readonly ratio: number
} & (
    | { readonly job: RunningJob; readonly creation?: never }
    | { readonly creation: Creation; readonly job?: never }
)

/** A slot where it belongs on the wall. */
export interface Placed {
    readonly box: Place
    readonly slot: Slot
}

/** The runs that will add to the versions of a creation. */
export function runningFor(
    creation: Creation,
    jobs: readonly GenerationJob[],
): readonly RunningJob[] {
    return jobs
        .filter((job) => job.status === 'running')
        .filter(({ rootId }) => rootId === rootOf(creation))
}

/** What stands in for a job until it is done. */
function waitingSlots(job: RunningJob): readonly Slot[] {
    return Array.from({ length: job.count }, (_, at) => ({
        key: `${job.id}:${at}`,
        ratio: ratioOf(job.ratio),
        job,
    }))
}

/** A creation at a place of its own. */
export function madeSlot(creation: Creation): Slot {
    return { key: creation.id, ratio: ratioOf(creation.ratio), creation }
}

/**
 * Everything in the gallery with what is being made in between, newest first. Each
 * waits where its picture is going to be, whichever of them is done first.
 */
export function wallSlots(
    jobs: readonly GenerationJob[],
    kept: readonly Creation[],
): readonly Slot[] {
    const waiting = jobs
        .filter((job) => job.status === 'running')
        .flatMap((job) =>
            waitingSlots(job).map((slot, at) => ({ slot, askedAt: inTurn(job.askedAt, at) })),
        )
    const made = kept.map((creation) => ({ slot: madeSlot(creation), askedAt: creation.createdAt }))

    return [...waiting, ...made].toSorted((a, b) => b.askedAt - a.askedAt).map(({ slot }) => slot)
}

/** The jobs one press of send started, without the changes that were made to their pictures. */
export function jobsOf(run: string, jobs: readonly GenerationJob[]): readonly GenerationJob[] {
    return jobs.filter(({ rootId, runId }) => runId === run && rootId === undefined)
}

/**
 * Everything one press of send made, in the order it was asked for. Each place
 * shows the newest version of its picture. A picture without any version left
 * has no place.
 */
export function runSlots(
    run: string,
    jobs: readonly GenerationJob[],
    gallery: Stored,
): readonly Slot[] {
    const firsts = firstsOf(run, gallery)
    const place = (key: string, first: Creation | undefined): readonly Slot[] => {
        const creation = first && versionsOf(first, gallery.kept).at(-1)

        return creation === undefined ? [] : [{ key, ratio: ratioOf(creation.ratio), creation }]
    }
    const here = jobsOf(run, jobs)
    const made = here.flatMap((job) =>
        job.status === 'running'
            ? waitingSlots(job)
            : job.outputs.flatMap(({ id }, at) =>
                  place(
                      `${job.id}:${at}`,
                      firsts.find((first) => first.id === id),
                  ),
              ),
    )
    const fromHere = new Set(
        here.flatMap((job) => (job.status === 'done' ? job.outputs.map(({ id }) => id) : [])),
    )
    const stored = firsts
        .filter(({ id }) => !fromHere.has(id))
        .flatMap((first) => place(first.id, first))

    return [...stored, ...made]
}
