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
 * One object URL per file for as long as it is stored. A picture that was already
 * on screen keeps its pixels through a reload, and a wall of a thousand costs its
 * URLs once.
 */
function heldUrls() {
    const urls = new Map<string, string>()

    const releaseExcept = (stored: ReadonlySet<string>) => {
        for (const [id, url] of urls) {
            if (!stored.has(id)) {
                URL.revokeObjectURL(url)
                urls.delete(id)
            }
        }
    }

    const show = (record: CreationRecord): Creation => {
        const creation = toCreation(record, urls.get(record.id))
        urls.set(record.id, creation.url)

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
        const urls = heldUrls()
        let latest = 0

        const load = async () => {
            latest += 1
            const turn = latest
            const [kept, deleted] = await Promise.all([listCreations(), listTrash()])

            // A newer read is on its way, or nobody is listening any more.
            if (turn === latest) {
                urls.releaseExcept(new Set([...kept, ...deleted].map(({ id }) => id)))
                setCreations({
                    kept: withFirstVersions(kept).map((record) => urls.show(record)),
                    deleted: deleted.map((record) => urls.show(record)),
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
            urls.releaseExcept(new Set())
        }
    }, [])

    return creations
}
