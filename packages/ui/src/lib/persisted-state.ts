import { useCallback, useMemo, useSyncExternalStore } from 'react'
import type { z } from 'zod'

/** Everything on screen that shows a stored value, told when one is written. */
const readers = new Set<() => void>()

/** What storage refused. Losing persistence is not worth breaking the interaction over. */
const unsaved = new Map<string, string>()

function subscribe(reader: () => void): () => void {
    readers.add(reader)

    return () => {
        readers.delete(reader)
    }
}

function tellReaders(): void {
    for (const reader of readers) {
        reader()
    }
}

function read(key: string): string | null {
    try {
        return unsaved.get(key) ?? globalThis.localStorage?.getItem(key) ?? null
    } catch {
        return null
    }
}

function write(key: string, raw: string): void {
    try {
        globalThis.localStorage?.setItem(key, raw)
        unsaved.delete(key)
    } catch {
        unsaved.set(key, raw)
    }

    tellReaders()
}

/**
 * Anything already on disk goes through `schema`, so a stale or hand-edited
 * entry from an older build falls back to the default rather than reaching the
 * UI as the wrong shape.
 */
function parse<Schema extends z.ZodType>(
    raw: string | null,
    schema: Schema,
    fallback: z.output<Schema>,
): z.output<Schema> {
    if (raw === null) {
        return fallback
    }

    try {
        const parsed = schema.safeParse(JSON.parse(raw))

        return parsed.success ? parsed.data : fallback
    } catch {
        return fallback
    }
}

/** Forgets a stored value, on screen as well, so everything that shows it falls back to its default. */
export function clearPersistedState(key: string): void {
    unsaved.delete(key)

    try {
        globalThis.localStorage?.removeItem(key)
    } catch {
        // Nothing was persisted in the first place, so nothing to forget.
    }

    tellReaders()
}

/**
 * `useState`, except the value is restored on the next launch, validated on the
 * way in and shared by everything that uses the same key. A change is worked out
 * from the value as it is at that moment, so a screen that has been open for a
 * while never writes back an old copy. Writes are synchronous, which is fine at
 * this size: the composer stores one small object.
 */
export function usePersistedState<Schema extends z.ZodType>(
    key: string,
    schema: Schema,
    fallback: z.output<Schema>,
): readonly [z.output<Schema>, (change: (current: z.output<Schema>) => z.output<Schema>) => void] {
    const raw = useSyncExternalStore(subscribe, () => read(key))
    const value = useMemo(() => parse(raw, schema, fallback), [fallback, raw, schema])

    const store = useCallback(
        (change: (current: z.output<Schema>) => z.output<Schema>) => {
            write(key, JSON.stringify(change(parse(read(key), schema, fallback))))
        },
        [fallback, key, schema],
    )

    return [value, store]
}
