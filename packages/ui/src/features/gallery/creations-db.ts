import { hasLocalDb, withStores } from './local-db'
import { usageOf, type CreationPatch, type CreationRecord, type UsageRecord } from './records'

export type { CreationPatch, CreationRecord, UsageRecord } from './records'

/**
 * Finished creations and what they cost, persisted so the gallery survives a
 * restart. Environments without IndexedDB (tests) fall back to in-memory maps,
 * which keeps callers oblivious at the cost of persistence they don't need.
 */

const memory = new Map<string, CreationRecord>()
const usageMemory = new Map<string, UsageRecord>()

/** How long a deleted creation can still be put back. */
const TRASH_DAYS = 30

const listeners = new Set<() => void>()

/**
 * Calls back after anything stored here has changed, whoever changed it, so a
 * screen that shows it can read it again. Returns the way to stop listening.
 */
export function onCreationsChange(listener: () => void): () => void {
    listeners.add(listener)

    return () => {
        listeners.delete(listener)
    }
}

function announce(): void {
    for (const listener of listeners) {
        listener()
    }
}

async function allCreations(): Promise<readonly CreationRecord[]> {
    if (!hasLocalDb()) return [...memory.values()]

    return (
        (await withStores<CreationRecord[]>(['creations'], 'readonly', (store) =>
            store('creations').getAll(),
        )) ?? []
    )
}

/** Everything in the gallery, newest first. */
export async function listCreations(): Promise<readonly CreationRecord[]> {
    const records = await allCreations()

    return records
        .filter((record) => record.deletedAt === undefined)
        .toSorted((a, b) => b.createdAt - a.createdAt)
}

/** Everything deleted and still restorable, most recently deleted first. */
export async function listTrash(): Promise<readonly CreationRecord[]> {
    const records = await allCreations()

    return records
        .filter((record) => record.deletedAt !== undefined)
        .toSorted((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0))
}

/** Number versions at commit time, including concurrent edits of an older version. */
function versioned(record: CreationRecord, history: readonly UsageRecord[]): CreationRecord {
    if (record.parentId === undefined) return record
    const existing = history.find((entry) => entry.id === record.id)
    const latest = history
        .filter((entry) => entry.rootId === record.rootId)
        .reduce((maximum, entry) => Math.max(maximum, entry.version ?? 1), 1)
    return { ...record, version: existing?.version ?? latest + 1 }
}

export async function saveCreations(
    records: readonly CreationRecord[],
): Promise<readonly CreationRecord[]> {
    const saved: CreationRecord[] = []
    if (!hasLocalDb()) {
        for (const record of records) {
            const next = versioned(record, [...usageMemory.values()])
            memory.set(next.id, next)
            usageMemory.set(next.id, usageOf(next))
            saved.push(next)
        }
        announce()

        return saved
    }

    await withStores(['creations', 'usage'], 'readwrite', (store) => {
        const request = store('usage').getAll()
        request.addEventListener('success', () => {
            const history = request.result as UsageRecord[]
            for (const record of records) {
                const next = versioned(record, history)
                const metadata = usageOf(next)
                store('creations').put(next)
                store('usage').put(metadata)
                history.push(metadata)
                saved.push(next)
            }
        })

        return null
    })
    announce()

    return saved
}

/**
 * Changes what may change about stored creations. One transaction for the lot,
 * so a change to a whole selection either lands or doesn't.
 */
export async function patchCreations(ids: readonly string[], patch: CreationPatch): Promise<void> {
    if (!hasLocalDb()) {
        for (const id of ids) {
            const record = memory.get(id)
            if (record !== undefined) memory.set(id, { ...record, ...patch })
        }
        announce()

        return
    }

    await withStores(['creations'], 'readwrite', (store) => {
        for (const id of ids) {
            const request = store('creations').get(id)
            request.addEventListener('success', () => {
                const record = request.result as CreationRecord | undefined
                if (record !== undefined) store('creations').put({ ...record, ...patch })
            })
        }

        return null
    })
    announce()
}

/** Erases creations for good. The gallery's delete sets `deletedAt` instead. */
export async function deleteCreations(ids: readonly string[]): Promise<void> {
    if (!hasLocalDb()) {
        for (const id of ids) {
            memory.delete(id)
        }
        announce()

        return
    }

    await withStores(['creations'], 'readwrite', (store) => {
        for (const id of ids) {
            store('creations').delete(id)
        }

        return null
    })
    announce()
}

/** Erases whatever has been in the trash for longer than thirty days. */
export async function emptyOldTrash(now = Date.now()): Promise<void> {
    const oldest = now - TRASH_DAYS * 86_400_000
    const expired = (await listTrash()).filter((record) => (record.deletedAt ?? now) < oldest)

    if (expired.length > 0) {
        await deleteCreations(expired.map((record) => record.id))
    }
}

/** How many creations are stored, without reading a single blob back out. */
export async function countCreations(): Promise<number> {
    if (!hasLocalDb()) return memory.size

    return (
        (await withStores<number>(['creations'], 'readonly', (store) =>
            store('creations').count(),
        )) ?? 0
    )
}

/** Empties the database. Only the settings page's erase reaches for this. */
export async function clearCreations(): Promise<void> {
    if (!hasLocalDb()) {
        memory.clear()
        usageMemory.clear()
        announce()

        return
    }

    await withStores(['creations', 'usage', 'runs'], 'readwrite', (store) => {
        store('creations').clear()
        store('usage').clear()

        return store('runs').clear()
    })
    announce()
}

/** Usage survives gallery deletion and is cleared by Erase all data. */
export async function listUsage(): Promise<readonly UsageRecord[]> {
    if (!hasLocalDb()) return [...usageMemory.values()]
    return (
        (await withStores<UsageRecord[]>(['usage'], 'readonly', (store) =>
            store('usage').getAll(),
        )) ?? []
    )
}

/** Writes down a run that made nothing. One that worked is written with its creations. */
export async function saveFailure(record: UsageRecord): Promise<void> {
    if (!hasLocalDb()) {
        usageMemory.set(record.id, record)
        announce()

        return
    }

    await withStores(['usage'], 'readwrite', (store) => store('usage').put(record))
    announce()
}

/** One creation, unless it was deleted. */
export async function getCreation(id: string): Promise<CreationRecord | undefined> {
    const record = hasLocalDb()
        ? await withStores<CreationRecord | undefined>(['creations'], 'readonly', (store) =>
              store('creations').get(id),
          )
        : memory.get(id)

    return record?.deletedAt === undefined ? (record ?? undefined) : undefined
}
