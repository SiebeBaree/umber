import { useEffect, useEffectEvent } from 'react'

/** Does something when what it is in goes away. */
export function useOnLeave(act: () => void): void {
    const leave = useEffectEvent(act)

    useEffect(() => () => leave(), [])
}
