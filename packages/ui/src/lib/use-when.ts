import { useEffect, useEffectEvent } from 'react'

/**
 * Does something with a value as soon as there is one, and not again for as long
 * as there is. `false` counts as no value, so a condition works too.
 */
export function useWhen<Value>(
    value: Value | false | null | undefined,
    act: (value: Value) => void,
): void {
    const isThere = value !== undefined && value !== null && value !== false
    const run = useEffectEvent(() => {
        if (value !== undefined && value !== null && value !== false) {
            act(value)
        }
    })

    useEffect(() => {
        if (isThere) {
            run()
        }
    }, [isThere])
}
