import { usageOf, type CreationRecord } from './records'

/**
 * The one IndexedDB database everything local lives in. IndexedDB rather than
 * the shell: it stores blobs natively, works in every shell the UI runs in, and
 * Electron persists it in the profile directory like any other site data.
 */

const DB_NAME = 'umber'
const DB_VERSION = 3

/** Creations hold the files, usage what each run cost, runs the video jobs still out. */
export type StoreName = 'creations' | 'usage' | 'runs'

const STORES: readonly StoreName[] = ['creations', 'usage', 'runs']

/** False in tests, whose callers then keep their rows in memory. */
export function hasLocalDb(): boolean {
    return typeof indexedDB !== 'undefined'
}

/** Usage arrived after creations did, so its first rows come from those already stored. */
function backfillUsage(transaction: IDBTransaction): void {
    const usage = transaction.objectStore('usage')
    const cursor = transaction.objectStore('creations').openCursor()

    cursor.addEventListener('success', () => {
        const row = cursor.result

        if (row !== null) {
            usage.put(usageOf(row.value as CreationRecord))
            row.continue()
        }
    })
}

function openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION)

        request.addEventListener('upgradeneeded', () => {
            const { result: db, transaction } = request
            const added = STORES.filter((name) => !db.objectStoreNames.contains(name))

            for (const name of added) {
                db.createObjectStore(name, { keyPath: 'id' })
            }

            if (transaction !== null && added.includes('usage')) {
                backfillUsage(transaction)
            }
        })
        request.addEventListener('success', () => {
            resolve(request.result)
        })
        request.addEventListener('error', () => {
            reject(request.error ?? new Error('IndexedDB open failed'))
        })
    })
}

/**
 * Runs one transaction and settles when it commits, closing the database
 * after. Whatever request `run` returns is the answer.
 */
export async function withStores<T>(
    names: readonly StoreName[],
    mode: IDBTransactionMode,
    run: (store: (name: StoreName) => IDBObjectStore) => IDBRequest<T> | null,
): Promise<T | null> {
    const db = await openDb()

    try {
        return await new Promise<T | null>((resolve, reject) => {
            const transaction = db.transaction([...names], mode)
            const request = run((name) => transaction.objectStore(name))

            transaction.addEventListener('complete', () => {
                resolve(request === null ? null : request.result)
            })
            transaction.addEventListener('abort', () => {
                reject(transaction.error ?? new Error('IndexedDB transaction aborted'))
            })
            transaction.addEventListener('error', () => {
                reject(transaction.error ?? new Error('IndexedDB transaction failed'))
            })
        })
    } finally {
        db.close()
    }
}
