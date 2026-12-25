import { useEffect, useState } from 'react'

import type { GenerationJob } from '../generate/job'
import { allCreations, onCreationsChange } from './creations-db'
import { toCreation, type Creation, type CreationRecord } from './records'

/** Everything stored, as the screens show it. */
export interface Creations {
    /** `unreadable` when the database cannot be opened. That is not the same as empty. */
    readonly state: 'reading' | 'read' | 'unreadable'
    /** Newest first. */
    readonly kept: readonly Creation[]
    /** Still possible to put back, most recently deleted first. */
    readonly deleted: readonly Creation[]
    /** What was in the gallery since the app started and is not now: in the trash, or erased. */
    readonly gone: ReadonlySet<string>
}

const NOTHING_YET: Creations = { state: 'reading', kept: [], deleted: [], gone: new Set() }

/** A creation others were edited from is their first version, which its own row cannot know. */
function withFirstVersions(records: readonly CreationRecord[]): readonly CreationRecord[] {
    const roots = new Set(records.flatMap(({ rootId }) => rootId ?? []))

    return records.map((record) => (roots.has(record.id) ? { ...record, version: 1 } : record))
}

/**
 * Turns what is stored into what is on show. A creation that did not change comes
 * out of a reload as the very same object, so a heart on one picture never redraws
 * the thousand around it. One that did still has the file it is on screen with.
 */
function creationsOnShow() {
    let shown = new Map<string, Creation>()

    const show = (record: CreationRecord): Creation => {
        const before = shown.get(record.id)
        const creation = toCreation(record)

        if (before === undefined) {
            return creation
        }

        return JSON.stringify(before) === JSON.stringify(creation)
            ? before
            : { ...creation, image: before.image }
    }

    return (records: readonly CreationRecord[]) => {
        const creations = withFirstVersions(records).map((record) => show(record))
        shown = new Map(creations.map((creation) => [creation.id, creation]))

        return creations
    }
}

function newestFirst(a: Creation, b: Creation): number {
    return b.createdAt - a.createdAt
}

function sorted(creations: readonly Creation[], gone: ReadonlySet<string>): Creations {
    return {
        state: 'read',
        kept: creations.filter(({ deletedAt }) => deletedAt === undefined).toSorted(newestFirst),
        deleted: creations
            .filter(({ deletedAt }) => deletedAt !== undefined)
            .toSorted((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0) || newestFirst(a, b)),
        gone,
    }
}

/** Remembers everything that was ever in the gallery, and says what of it is not there now. */
function goneSinceStart() {
    const seen = new Set<string>()

    return (records: readonly CreationRecord[]) => {
        const here = new Set(
            records.filter(({ deletedAt }) => deletedAt === undefined).map(({ id }) => id),
        )

        for (const { id } of records) {
            seen.add(id)
        }

        return seen.difference(here)
    }
}

/** The stored creations, read again after every change to them. */
export function useCreations(): Creations {
    const [creations, setCreations] = useState(NOTHING_YET)

    useEffect(() => {
        const show = creationsOnShow()
        const gone = goneSinceStart()
        let latest = 0

        const load = async () => {
            latest += 1
            const turn = latest
            const records = await allCreations()

            // Otherwise a newer read is on its way, or nobody is listening any more.
            if (turn === latest) {
                setCreations(sorted(show(records), gone(records)))
            }
        }

        const reload = () => {
            load().catch(() => {
                // What was read before still stands.
                setCreations((current) =>
                    current.state === 'read' ? current : { ...current, state: 'unreadable' },
                )
            })
        }

        reload()
        const stop = onCreationsChange(reload)

        return () => {
            stop()
            latest = 0
        }
    }, [])

    return creations
}

/**
 * The gallery with what this session made on top. A result shows before it is
 * read back, and keeps the file it landed with for as long as its run is around,
 * so nothing on screen loads twice. One that could not be stored is here too.
 */
export function withOutputs(stored: Creations, jobs: readonly GenerationJob[]): Creations {
    const outputs = jobs.flatMap((job) => (job.status === 'done' ? job.outputs : []))

    if (outputs.length === 0) {
        return stored
    }

    const files = new Map(outputs.map(({ id, image }) => [id, image]))
    const known = new Set(stored.kept.map(({ id }) => id))
    const kept = stored.kept.map((creation) => {
        const image = files.get(creation.id)

        return image === undefined ? creation : { ...creation, image }
    })
    const added = outputs.filter(({ id }) => !known.has(id) && !stored.gone.has(id))

    return {
        ...stored,
        kept: added.length === 0 ? kept : [...added, ...kept].toSorted(newestFirst),
    }
}
