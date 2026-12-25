/**
 * What was made since the app started and nobody has seen yet. It comes up like a
 * print in a tray the first time it is on screen, wherever that is, and only then.
 */
const unseen = new Set<string>()

export function markFresh(ids: readonly string[]): void {
    for (const id of ids) {
        unseen.add(id)
    }
}

export function isFresh(id: string): boolean {
    return unseen.has(id)
}

export function markSeen(id: string): void {
    unseen.delete(id)
}
