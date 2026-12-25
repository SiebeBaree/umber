import type { Creation } from './records'

/** What belongs together: the versions of one picture, and the pictures of one run. */

/** Where the first version of something can be. A deleted one still says which run it was made in. */
export interface Stored {
    readonly kept: readonly Creation[]
    readonly deleted: readonly Creation[]
}

/** The first version of a creation, which is itself when it was made from nothing. */
export function rootOf({ id, rootId }: Pick<Creation, 'id' | 'rootId'>): string {
    return rootId ?? id
}

const byVersion = (a: Creation, b: Creation) =>
    (a.version ?? 1) - (b.version ?? 1) || a.createdAt - b.createdAt

/** Every version of a creation, oldest first. */
export function versionsOf(creation: Creation, kept: readonly Creation[]): readonly Creation[] {
    return kept.filter((each) => rootOf(each) === rootOf(creation)).toSorted(byVersion)
}

/** One past the newest version there is. Storing it settles the number when two runs land together. */
export function nextVersion(creation: Creation, kept: readonly Creation[]): number {
    return (versionsOf(creation, kept).at(-1)?.version ?? 1) + 1
}

/** The run a creation started in, however often it was changed since. One from before runs is its own. */
export function runOf(creation: Creation, { deleted, kept }: Stored): string {
    const root = rootOf(creation)
    const first = [creation, ...kept, ...deleted].find(({ id }) => id === root) ?? creation

    return first.runId ?? first.id
}

/** The first versions of everything a run made, in the order it was asked for, which is newest first. */
export function firstsOf(run: string, { deleted, kept }: Stored): readonly Creation[] {
    return [...kept, ...deleted]
        .filter((each) => rootOf(each) === each.id && (each.runId ?? each.id) === run)
        .toSorted((a, b) => b.createdAt - a.createdAt)
}
