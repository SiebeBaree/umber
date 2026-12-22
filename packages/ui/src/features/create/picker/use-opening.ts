import { useCallback, useRef, useState } from 'react'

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

/** Opening and closing the panel, and where the keyboard goes when it closes. */
export function useOpening({ focusPrompt, onLocked }: OpeningProps) {
    const [open, setOpen] = useState(false)
    const triggerRef = useRef<HTMLButtonElement>(null)
    const toPrompt = useRef(false)

    useShortcut(OPEN_PICKER, () => {
        if (isInFront(triggerRef.current)) {
            toPrompt.current = true
            setOpen((current) => !current)
        }
    })

    const changeOpen = useCallback((next: boolean) => {
        if (next) {
            toPrompt.current = false
        }

        setOpen(next)
    }, [])

    const done = useCallback(() => {
        toPrompt.current = true
        setOpen(false)
    }, [])

    const locked = useCallback<PickerProps['onLocked']>(
        (model) => {
            setOpen(false)
            onLocked(model)
        },
        [onLocked],
    )

    const returnFocus = useCallback(
        (event: Event) => {
            if (toPrompt.current) {
                event.preventDefault()
                focusPrompt()
            }
        },
        [focusPrompt],
    )

    return { open, triggerRef, changeOpen, done, locked, returnFocus }
}
