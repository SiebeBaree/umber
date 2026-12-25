import type { Creation } from '../gallery/records'

/** More than this never fits under the bar. */
const MOST = 6

/** Longer than two letters, and still about nothing. */
const FILLER = new Set(
    (
        'the and with under from for into that this very pale some over near next without ' +
        'one two three four five these those has have are was not but you your his her its our ' +
        'their all any like make made'
    ).split(' '),
)

function wordsOf(text: string): readonly string[] {
    return text
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter((word) => word.length > 2 && !FILLER.has(word))
        .map((word) => word.replace(/s$/u, ''))
}

/** The words of every prompt, which are looked through again with every letter that is typed. */
const known = new WeakMap<Creation, ReadonlySet<string>>()

function wordsIn(creation: Creation): ReadonlySet<string> {
    const words = known.get(creation) ?? new Set(wordsOf(creation.prompt))
    known.set(creation, words)

    return words
}

/**
 * What someone made before that these words are about, the closest first. One
 * word in common is a coincidence, unless nothing has more than that.
 */
export function alreadyMade(text: string, kept: readonly Creation[]): readonly Creation[] {
    const wanted = new Set(wordsOf(text))

    if (wanted.size === 0) {
        return []
    }

    const found = kept
        .map((creation) => ({
            creation,
            hits: wanted.intersection(wordsIn(creation)).size,
        }))
        .filter(({ hits }) => hits > 0)
        .toSorted((a, b) => b.hits - a.hits)
    const enough = Math.min(2, found[0]?.hits ?? 0)

    return found
        .filter(({ hits }) => hits >= enough)
        .slice(0, MOST)
        .map(({ creation }) => creation)
}
