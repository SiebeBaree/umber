import { useState } from 'react'

import { useShortcut } from '../../lib/use-shortcut'
import type { Slot } from '../gallery/slots'
import { NEXT, PREVIOUS } from '../piece/use-piece-keys'
import { usePicks } from './use-picks'

/**
 * Which picture of a comparison is on show. The digits and the arrows go from one
 * to another. Whoever comes back from an open one finds that very picture.
 */
export function useShown(slots: readonly Slot[], open: string | undefined, isOn: boolean) {
    const [key, setKey] = useState<string>()
    const opened = slots.find(({ creation }) => open !== undefined && creation?.id === open)
    const at = Math.max(
        0,
        slots.findIndex((slot) => slot.key === key),
    )

    if (opened !== undefined && opened.key !== key) {
        setKey(opened.key)
    }

    const show = (slot: Slot | undefined) => {
        if (slot !== undefined) {
            setKey(slot.key)
        }
    }

    usePicks((digit) => show(slots[digit]), isOn)
    useShortcut(PREVIOUS, () => show(slots.at(at - 1)), isOn)
    useShortcut(NEXT, () => show(slots[(at + 1) % slots.length]), isOn)

    return { shown: slots[at], show }
}
