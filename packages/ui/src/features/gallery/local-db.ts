import { usageOf, type CreationRecord } from './records'

/**
 * The one IndexedDB database everything local lives in. IndexedDB rather than
 * the shell: it stores blobs natively, works in every shell the UI runs in, and
 * Electron persists it in the profile directory like any other site data.
 */

const DB_NAME = 'umber'
const DB_VERSION = 4

/**
 * Creations hold the files, usage what each run cost, runs the video jobs still
 * out, thumbs the small copies the gallery shows.
 */
type StoreName = 'creations' | 'usage' | 'runs' | 'thumbs'

const STORES: readonly StoreName[] = ['creations', 'usage', 'runs', 'thumbs']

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

/** The one connection. Everybody waits for the same one to open and nobody closes it. */
let connection: Promise<IDBDatabase> | null = null

function connect(): Promise<IDBDatabase> {
    connection ??= openDb().catch((error: unknown) => {
        connection = null
        throw error
    })

    return connection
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
            const { result: db } = request
            const forget = () => {
                connection = null
            }

            // Another window with a newer Umber wants the database, or the disk took it away.
            db.addEventListener('versionchange', () => {
                db.close()
                forget()
            })
            db.addEventListener('close', forget)
            resolve(db)
        })
        request.addEventListener('error', () => {
            reject(request.error ?? new Error('IndexedDB open failed'))
        })
    })
}

/** Runs one transaction. Settles when it commits, with whatever `run` returned. */
async function commit<T>(
    names: readonly StoreName[],
    mode: IDBTransactionMode,
    run: (transaction: IDBTransaction) => T,
): Promise<T> {
    const db = await connect()

    return new Promise((resolve, reject) => {
        const transaction = db.transaction([...names], mode)
        const returned = run(transaction)

        transaction.addEventListener('complete', () => {
            resolve(returned)
        })
        transaction.addEventListener('abort', () => {
            reject(transaction.error ?? new Error('IndexedDB transaction aborted'))
        })
        transaction.addEventListener('error', () => {
            reject(transaction.error ?? new Error('IndexedDB transaction failed'))
        })
    })
}

/** The answer of one store to one question. */
export async function readStore<T>(
    name: StoreName,
    ask: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
    const request = await commit([name], 'readonly', (transaction) =>
        ask(transaction.objectStore(name)),
    )

    return request.result
}

/** Changes these stores together: either all of it is stored or none of it. */
export function writeStores(
    names: readonly StoreName[],
    change: (store: (name: StoreName) => IDBObjectStore) => void,
): Promise<void> {
    return commit(names, 'readwrite', (transaction) =>
        change((name) => transaction.objectStore(name)),
    )
}
