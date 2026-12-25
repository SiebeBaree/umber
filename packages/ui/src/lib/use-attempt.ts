import { useRef } from 'react'

/**
 * Numbers the attempts at something that takes a while, because only the last
 * one counts. Each answers whether it still is the last.
 */
export function useAttempt(): () => () => boolean {
    const latest = useRef(0)

    return () => {
        latest.current += 1

        const attempt = latest.current

        return () => attempt === latest.current
    }
}
