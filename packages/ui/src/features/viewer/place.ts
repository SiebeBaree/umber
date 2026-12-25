import type { Creation } from '../gallery/records'
import type { Creations } from '../gallery/use-creations'
import type { GenerationJob, RunningJob } from '../generate/job'

/**
 * Where the viewer is and what lies around it, worked out from what there is.
 * Left and Right walk the page it was opened from. The thumbnails under a
 * picture are its versions, and whatever it was compared with.
 */

/** Everything that can be shown, by id, the page's own first and in its order. What was deleted is not in it. */
export type Pool = ReadonlyMap<string, Creation>

/**
 * The gallery has the last word. The rest is there for a result that has only
 * just landed, and for one that could not be stored.
 */
export function poolOf(
    siblings: readonly Creation[],
    jobs: readonly GenerationJob[],
    { gone, kept }: Pick<Creations, 'gone' | 'kept'>,
): Pool {
    const made = jobs.flatMap((job) => (job.status === 'done' ? job.outputs : []))
    const pool = new Map([...siblings, ...made, ...kept].map((creation) => [creation.id, creation]))

    for (const id of gone) {
        pool.delete(id)
    }

    return pool
}

/** The first version of a creation, which is itself when it was edited from nothing. */
export function rootOf({ id, rootId }: Creation): string {
    return rootId ?? id
}

const byVersion = (a: Creation, b: Creation) =>
    (a.version ?? 1) - (b.version ?? 1) || a.createdAt - b.createdAt

export interface Row {
    /** The thumbnails, in order. */
    readonly pictures: readonly Creation[]
    /** Every version of the one on show, oldest first. */
    readonly versions: readonly Creation[]
    /** The results it was compared with, itself included. Empty without a comparison. */
    readonly compared: readonly Creation[]
}

/**
 * The compared results come first, in the order of the page, and what was made
 * from them follows. So 1 to 4 stay in place, and Right goes right.
 */
export function rowOf(current: Creation, pool: Pool): Row {
    const all = [...pool.values()]
    const versions = all
        .filter((creation) => rootOf(creation) === rootOf(current))
        .toSorted(byVersion)
    const compareId =
        current.compareId ?? versions.find((version) => version.compareId !== undefined)?.compareId
    const compared =
        compareId === undefined ? [] : all.filter((creation) => creation.compareId === compareId)
    const own = versions.filter((version) => compared.includes(version))

    // Compared edits of one picture are versions of it, and already in order.
    if (own.length === compared.length) {
        return { pictures: versions, versions, compared: own }
    }

    const roots = new Set(compared.map((result) => rootOf(result)))
    const edits = all
        .filter((creation) => roots.has(rootOf(creation)) && !compared.includes(creation))
        .toSorted(byVersion)

    return { pictures: [...compared, ...edits], versions, compared }
}

/** The runs that will add to a picture's versions. */
export function runningFor(current: Creation, jobs: readonly GenerationJob[]) {
    return jobs.filter(
        (job): job is RunningJob => job.status === 'running' && job.rootId === rootOf(current),
    )
}

/** One past the newest version there is. Storing it settles the number when two runs land together. */
export function nextVersion({ versions }: Row): number {
    return (versions.at(-1)?.version ?? 1) + 1
}

/** The nearest one still there in a direction, or undefined at the end. */
export function beside(
    list: readonly Creation[],
    id: string,
    by: -1 | 1,
    pool: Pool,
): Creation | undefined {
    const at = list.findIndex((creation) => creation.id === id)
    const onward = by === 1 ? list.slice(at + 1) : list.slice(0, Math.max(0, at)).toReversed()

    return onward.flatMap((creation) => pool.get(creation.id) ?? [])[0]
}

/**
 * Where to go from one that is gone: on to the next, or back when it was the last
 * one. A version that was not on the page itself gives way to the one it was
 * opened from, `anchor`. Undefined once nothing is left.
 */
export function afterDeleting(
    anchor: string,
    siblings: readonly Creation[],
    { pictures }: Row,
    pool: Pool,
): Creation | undefined {
    return (
        pool.get(anchor) ??
        beside(siblings, anchor, 1, pool) ??
        beside(siblings, anchor, -1, pool) ??
        pictures.at(-1)
    )
}
