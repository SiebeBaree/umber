/** Tells everyone who listens that something changed. What it was they look up themselves. */
export function createSignal() {
    const listeners = new Set<() => void>()

    return {
        announce: () => {
            for (const listener of listeners) {
                listener()
            }
        },
        /** Returns the way to stop listening. */
        subscribe: (listener: () => void) => {
            listeners.add(listener)

            return () => {
                listeners.delete(listener)
            }
        },
    }
}
