import { useEffect, useRef } from 'react'

/** How long a question has to be on screen before a yes counts. */
const TIME_TO_READ = 500

/**
 * Tells whether a question can have been read by now. One that appeared or
 * changed under the pointer was not, so a yes to it is dropped.
 */
export function useReadGuard(question: string | undefined): () => boolean {
    const changedAt = useRef(0)

    useEffect(() => {
        changedAt.current = Date.now()
    }, [question])

    return () => Date.now() - changedAt.current >= TIME_TO_READ
}
