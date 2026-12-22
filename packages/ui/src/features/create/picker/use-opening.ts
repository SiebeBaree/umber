import { useCallback, useRef, useState, type KeyboardEvent } from 'react'

import { isInFront } from '../../../lib/in-front'
import { useShortcut, type Shortcut } from '../../../lib/use-shortcut'
import type { PickerProps } from './use-picker'

/** Fires mid-prompt: changing the model is something people do while they write. */
const OPEN_PICKER: Shortcut = { key: 'p', meta: true, whileTyping: true }

export interface OpeningProps {
    readonly onLocked: PickerProps['onLocked']
    /** Hands the keyboard back to the prompt. */
    readonly focusPrompt: () => void
}

/** Where the keyboard goes when the panel closes: its button, or the prompt while `toPrompt` says so. */
function useReturnFocus(focusPrompt: () => void) {
    const toPrompt = useRef(false)

    const returnFocus = useCallback(
        (event: Event) => {
            if (toPrompt.current) {
                event.preventDefault()
                focusPrompt()
            }
        },
        [focusPrompt],
    )

    return { toPrompt, returnFocus }
}

/** Opening and closing the panel, and where the keyboard goes when it closes. */
export function useOpening({ focusPrompt, onLocked }: OpeningProps) {
    const [open, setOpen] = useState(false)
    const triggerRef = useRef<HTMLButtonElement>(null)
    const { returnFocus, toPrompt } = useReturnFocus(focusPrompt)

    useShortcut(OPEN_PICKER, () => {
        if (isInFront(triggerRef.current)) {
            toPrompt.current = true
            setOpen((current) => !current)
        }
    })

    const changeOpen = useCallback(
        (next: boolean) => {
            if (next) {
                toPrompt.current = false
            }

            setOpen(next)
        },
        [toPrompt],
    )

    // A tooltip over a row takes Escape for itself, and one press has to be
    // enough to leave.
    const leave = useCallback((event: KeyboardEvent) => {
        if (event.key === 'Escape') {
            setOpen(false)
        }
    }, [])

    const done = useCallback(() => {
        toPrompt.current = true
        setOpen(false)
    }, [toPrompt])

    const locked = useCallback<PickerProps['onLocked']>(
        (model) => {
            // The prompt first: what has the keyboard now gets it back from the
            // dialog that asks for the key.
            focusPrompt()
            done()
            onLocked(model)
        },
        [done, focusPrompt, onLocked],
    )

    return { open, triggerRef, changeOpen, leave, done, locked, returnFocus }
}
