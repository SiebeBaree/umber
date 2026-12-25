import { createSignal } from '../../lib/signal'
import { readStore, writeStores } from './local-db'
import { usageOf, type CreationPatch, type CreationRecord, type UsageRecord } from './records'

/** Finished creations and what they cost, stored so the gallery survives a restart. */

/** How long a deleted creation can still be put back. */
export const TRASH_DAYS = 30

const changed = createSignal()

/** Calls back after anything stored here has changed, so a screen that shows it can read it again. */
export const onCreationsChange = changed.subscribe

/** Has everyone who shows what is stored read it again. */
export const announceCreations = changed.announce

/** Everything stored, deleted or not, in no order. */
export function allCreations(): Promise<readonly CreationRecord[]> {
    return readStore<CreationRecord[]>('creations', (store) => store.getAll())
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

    await writeStores(['creations', 'usage'], (store) => {
        const request = store('usage').getAll()
        request.addEventListener('success', () => {
            const history = request.result as UsageRecord[]
            for (const record of records) {
                const next = versioned(record, history)
                const metadata = usageOf(next)
                store('usage').put(metadata)
                history.push(metadata)
                // It lands in the folder of the picture it was made from, wherever that is by now.
                const parent = store('creations').get(record.parentId ?? record.id)
                parent.addEventListener('success', () => {
                    const { folder } = (parent.result ?? next) as CreationRecord
                    const filed = { ...next, folder }
                    store('creations').put(filed)
                    saved.push(filed)
                })
            }
        })
    })
    announceCreations()

    return saved
}

/**
 * Changes what may change about stored creations. One transaction for the lot,
 * so a change to a whole selection either lands or doesn't. It doesn't when one of
 * them was never stored, because then the change would be gone after a restart.
 */
export async function patchCreations(ids: readonly string[], patch: CreationPatch): Promise<void> {
    await writeStores(['creations'], (store) => {
        for (const id of ids) {
            const request = store('creations').get(id)
            request.addEventListener('success', () => {
                const record = request.result as CreationRecord | undefined
                if (record === undefined) request.transaction?.abort()
                else store('creations').put({ ...record, ...patch })
            })
        }
    })
    announceCreations()
}

/** Erases creations for good. The gallery's delete sets `deletedAt` instead. */
export async function deleteCreations(ids: readonly string[]): Promise<void> {
    await writeStores(['creations', 'thumbs'], (store) => {
        for (const id of ids) {
            store('creations').delete(id)
            store('thumbs').delete(id)
        }
    })
    announceCreations()
}

/** Erases whatever has been in the trash for longer than thirty days, and says what that was. */
export async function emptyOldTrash(): Promise<readonly string[]> {
    const now = Date.now()
    const oldest = now - TRASH_DAYS * 86_400_000
    const expired = (await allCreations()).flatMap(({ deletedAt = now, id }) =>
        deletedAt < oldest ? id : [],
    )

    if (expired.length > 0) {
        await deleteCreations(expired)
    }

    return expired
}

/** Empties the database. Only the settings page's erase reaches for this. */
export async function clearCreations(): Promise<void> {
    await writeStores(['creations', 'thumbs', 'usage', 'runs'], (store) => {
        store('creations').clear()
        store('thumbs').clear()
        store('usage').clear()
        store('runs').clear()
    })
    announceCreations()
}

/** Usage survives gallery deletion and is cleared by the settings page's erase. */
export function listUsage(): Promise<readonly UsageRecord[]> {
    return readStore<UsageRecord[]>('usage', (store) => store.getAll())
}

/** Writes down a run that made nothing. One that worked is written with its creations. */
export async function saveFailure(record: UsageRecord): Promise<void> {
    await writeStores(['usage'], (store) => store('usage').put(record))
    announceCreations()
}

/** One creation, unless it was deleted. */
export async function getCreation(id: string): Promise<CreationRecord | undefined> {
    const record = await readStore<CreationRecord | undefined>('creations', (store) =>
        store.get(id),
    )

    return record?.deletedAt === undefined ? record : undefined
}
