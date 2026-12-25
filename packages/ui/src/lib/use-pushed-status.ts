import { useEffect, useState } from 'react'

interface StatusSource<Status> {
    status(): Promise<Status>
    onStatus(listener: (status: Status) => void): () => void
}

interface PushedStatus<Status> {
    /** Null until it is known. */
    readonly status: Status | null
    /** It could not be read. A later change still makes up for that. */
    readonly isUnreadable: boolean
}

/**
 * How something in the shell is doing: read once, and pushed on every change
 * after that. It listens before it reads, so a change in between is not missed,
 * and the older answer does not overwrite it.
 */
export function usePushedStatus<Status>(
    source: StatusSource<Status> | undefined,
): PushedStatus<Status> {
    const [status, setStatus] = useState<Status | null>(null)
    const [isUnreadable, setUnreadable] = useState(false)

    useEffect(() => {
        let isAsking = true
        const receive = (next: Status) => {
            isAsking = false
            setStatus(() => next)
            setUnreadable(false)
        }
        const stopListening = source?.onStatus(receive)

        const read = async (from: StatusSource<Status>) => {
            const next = await from.status().catch(() => null)

            if (isAsking && next !== null) {
                receive(next)
            } else if (isAsking) {
                setUnreadable(true)
            }
        }

        if (source !== undefined) {
            void read(source)
        }

        return () => {
            isAsking = false
            stopListening?.()
        }
    }, [source])

    return { status, isUnreadable }
}
