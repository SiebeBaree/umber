import { useEffect, useRef } from 'react'

/** Always calls the newest version of a function, for whoever has to wait before calling it. */
export function useLatest<Args extends unknown[], Result>(run: (...args: Args) => Result) {
    const latest = useRef(run)

    useEffect(() => {
        latest.current = run
    })

    return (...args: Args) => latest.current(...args)
}
