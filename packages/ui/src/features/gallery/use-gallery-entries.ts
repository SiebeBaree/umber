import { useDeferredValue, useMemo } from 'react'

import { useGeneration, type GenerationJob } from '../generate/generation-context'
import { useGallery } from './gallery-context'
import type { MasonryItem } from './masonry'
import type { Creation } from './records'
import { knownWords, matchesSearch, parseSearch, type KnownWord } from './search-query'
import type { Creations } from './use-creations'

/** Everything the masonry can hold: a stored creation, or a run in flight. */
export type GalleryEntry =
    | (MasonryItem & { readonly kind: 'creation'; readonly image: Creation })
    | (MasonryItem & { readonly kind: 'pending'; readonly providerId: string })

export type CreationEntry = Extract<GalleryEntry, { kind: 'creation' }>

/** The narrowing the page's helpers all need: is this a stored creation? */
export function isCreation(entry: GalleryEntry): entry is CreationEntry {
    return entry.kind === 'creation'
}

/** One skeleton per expected file, exactly where the results will land. */
function pendingEntries(jobs: readonly GenerationJob[]): readonly GalleryEntry[] {
    return (
        jobs
            .filter((job) => job.status === 'running')
            // The store keeps runs oldest first; the masonry runs the other way.
            .toReversed()
            .flatMap((job) =>
                Array.from({ length: job.count }, (_, index) => ({
                    kind: 'pending' as const,
                    id: `${job.id}-pending-${index + 1}`,
                    ratio: job.ratio,
                    providerId: job.providerId,
                })),
            )
    )
}

function creationEntries(creations: readonly Creation[]): readonly GalleryEntry[] {
    return creations.map((image) => ({
        kind: 'creation',
        id: image.id,
        ratio: image.ratio,
        image,
    }))
}

const NO_CREATIONS: Creations = { kept: [], deleted: [] }
const NO_WORDS: readonly KnownWord[] = []

export interface GalleryEntries {
    /** False while the first load is still in flight. */
    readonly loaded: boolean
    readonly entries: readonly GalleryEntry[]
    /** The words the search field understands right now. */
    readonly known: readonly KnownWord[]
    /** True while something is typed in the search field. */
    readonly searching: boolean
    /** True while the wall shows what was deleted. */
    readonly inTrash: boolean
}

/**
 * What the gallery shows, newest first: every run in flight leads the masonry,
 * followed by everything stored. A search narrows that to the creations it
 * matches, and "deleted" among its words turns it to the trash.
 */
export function useGalleryEntries(): GalleryEntries {
    const { creations, search } = useGallery()
    const { jobs } = useGeneration()
    // The field answers every key at once and the wall catches up behind it.
    const text = useDeferredValue(search)
    const open = text !== null
    const { deleted, kept } = creations ?? NO_CREATIONS

    // Worked out each time the field opens, so "today" never means yesterday.
    const known = useMemo(
        () => (open ? knownWords([...kept, ...deleted], Date.now()) : NO_WORDS),
        [deleted, kept, open],
    )
    const query = useMemo(() => parseSearch(text ?? '', known), [text, known])
    const inTrash = query.filters.some(({ word }) => word.group === 'deleted')
    const searching = query.filters.length + query.words.length > 0

    const entries = useMemo(
        () =>
            searching
                ? creationEntries(
                      (inTrash ? deleted : kept).filter((creation) =>
                          matchesSearch(creation, query),
                      ),
                  )
                : [...pendingEntries(jobs), ...creationEntries(kept)],
        [deleted, inTrash, jobs, kept, query, searching],
    )

    return { loaded: creations !== null, entries, known, searching, inTrash }
}
