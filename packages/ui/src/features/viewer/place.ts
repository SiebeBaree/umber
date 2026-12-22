import type { Creation } from '../gallery/records'
import type { Creations } from '../gallery/use-creations'
import type { GenerationJob, RunningJob } from '../generate/job'

/**
 * Where the viewer is and what lies around it, worked out from what there is.
 * Left and Right walk the page it was opened from. The thumbnails under a
 * picture are its versions, and whatever it was compared with.
 */

/** Everything that can be shown, by id. What was deleted is not in it. */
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
 * A comparison keeps the order it has on Create. Opened from anywhere else, the
 * first to land leads.
 */
function comparisonOf(id: string, siblings: readonly Creation[], pool: Pool) {
    const results = [...pool.values()]
        .filter(({ compareId }) => compareId === id)
        .toSorted((a, b) => a.createdAt - b.createdAt)
    const first = siblings.every(({ compareId }) => compareId === id) ? siblings : []

    return [...new Set([...first, ...results].map((result) => result.id))].flatMap(
        (each) => pool.get(each) ?? [],
    )
}

/** The compared results come first and what was made from them follows, so 1 to 4 stay in place. */
export function rowOf(current: Creation, siblings: readonly Creation[], pool: Pool): Row {
    const all = [...pool.values()]
    const versions = all
        .filter((creation) => rootOf(creation) === rootOf(current))
        .toSorted(byVersion)
    const compareId =
        current.compareId ?? versions.find((version) => version.compareId !== undefined)?.compareId
    const compared = compareId === undefined ? [] : comparisonOf(compareId, siblings, pool)

    // Compared edits of one picture are versions of it, and already in order.
    if (compared.every((result) => rootOf(result) === rootOf(current))) {
        return { pictures: versions, versions, compared }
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

/** One past the newest version there is, counting the ones being made. */
export function nextVersion(current: Creation, pool: Pool, jobs: readonly GenerationJob[]): number {
    const made = [...pool.values()].filter((creation) => rootOf(creation) === rootOf(current))
    const making = runningFor(current, jobs)

    return (
        Math.max(
            ...[current, ...made].map(({ version = 1 }) => version),
            ...making.map(({ count, version = 1 }) => version + count - 1),
        ) + 1
    )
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
 * Where deleting leads: on to the next, or back when it was the last one. A
 * version that is not on the page itself gives way to the one it was opened
 * from, `anchor`. Undefined once nothing is left.
 */
export function afterDeleting(
    current: Creation,
    anchor: string,
    siblings: readonly Creation[],
    row: Row,
    pool: Pool,
): Creation | undefined {
    const others = new Map(pool)
    others.delete(current.id)

    return (
        others.get(anchor) ??
        beside(siblings, anchor, 1, others) ??
        beside(siblings, anchor, -1, others) ??
        beside(row.pictures, current.id, 1, others) ??
        beside(row.pictures, current.id, -1, others)
    )
}
