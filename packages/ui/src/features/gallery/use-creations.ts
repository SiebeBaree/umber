import { useEffect, useState } from 'react'

import { listCreations, listTrash, onCreationsChange, type CreationRecord } from './creations-db'
import { toCreation, type Creation } from './records'

/** Everything stored, as the screens show it. */
export interface Creations {
    /** Newest first. */
    readonly kept: readonly Creation[]
    /** Still possible to put back, most recently deleted first. */
    readonly deleted: readonly Creation[]
}

const NOTHING: Creations = { kept: [], deleted: [] }

/** A creation others were edited from is their first version, which its own row cannot know. */
function withFirstVersions(records: readonly CreationRecord[]): readonly CreationRecord[] {
    const roots = new Set(records.flatMap(({ rootId }) => rootId ?? []))

    return records.map((record) => (roots.has(record.id) ? { ...record, version: 1 } : record))
}

/**
 * The creations on show, each with one object URL for as long as it is stored. One
 * that did not change comes out of a reload as the very same object, so a heart on
 * one picture never redraws the thousand around it.
 */
function heldCreations() {
    const held = new Map<string, Creation>()

    const releaseExcept = (stored: ReadonlySet<string>) => {
        for (const [id, { url }] of held) {
            if (!stored.has(id)) {
                URL.revokeObjectURL(url)
                held.delete(id)
            }
        }
    }

    const show = (record: CreationRecord): Creation => {
        const before = held.get(record.id)
        const creation = toCreation(record, before?.url)

        if (before !== undefined && JSON.stringify(before) === JSON.stringify(creation)) {
            return before
        }

        held.set(record.id, creation)

        return creation
    }

    return { releaseExcept, show }
}

/**
 * The stored creations, read again after every change to them, and null until
 * the first read is in.
 */
export function useCreations(): Creations | null {
    const [creations, setCreations] = useState<Creations | null>(null)

    useEffect(() => {
        const held = heldCreations()
        let latest = 0

        const load = async () => {
            latest += 1
            const turn = latest
            const [kept, deleted] = await Promise.all([listCreations(), listTrash()])

            // A newer read is on its way, or nobody is listening any more.
            if (turn === latest) {
                held.releaseExcept(new Set([...kept, ...deleted].map(({ id }) => id)))
                setCreations({
                    kept: withFirstVersions(kept).map((record) => held.show(record)),
                    deleted: deleted.map((record) => held.show(record)),
                })
            }
        }

        const reload = () => {
            // An unreadable database shows as an empty gallery.
            load().catch(() => {
                setCreations((current) => current ?? NOTHING)
            })
        }

        reload()
        const stop = onCreationsChange(reload)

        return () => {
            stop()
            latest = 0
            held.releaseExcept(new Set())
        }
    }, [])

    return creations
}
