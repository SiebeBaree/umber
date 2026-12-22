import {
    type ChangeEvent,
    type KeyboardEvent,
    type RefObject,
    useCallback,
    useId,
    useLayoutEffect,
} from 'react'

import { useAppActive } from '../../lib/app-activity'
import { isInFront } from '../../lib/in-front'
import { useShortcut, type Shortcut } from '../../lib/use-shortcut'
import type { PromptSuggestions } from './prompt-suggestions'
import { useTypedPlaceholder } from './use-typed-placeholder'

/**
 * Bare `/`, so it only fires when the field does not already have focus —
 * otherwise it would be impossible to type a slash into a prompt.
 */
const FOCUS_PROMPT: Shortcut = { key: '/' }

const NOTHING_TYPED: PromptSuggestions = { prefix: '', endings: [''] }

export interface PromptFieldProps {
    readonly value: string
    readonly onChange: (value: string) => void
    readonly onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void
    /** The composer's own handle on the field, for handing the keyboard to it. */
    readonly fieldRef: RefObject<HTMLTextAreaElement | null>
    /** Sentences that type themselves while the field is empty, or one that just stands there. */
    readonly suggestions: PromptSuggestions | string
}

/**
 * Grows the field to fit its content.
 *
 * Reset to `auto` first, or `scrollHeight` reports the previous height and the
 * field could only ever grow. An empty field is left to the stylesheet rather
 * than measured: a textarea counts its *placeholder* in `scrollHeight`, so
 * measuring one would size the box to a wrapped suggestion the user never
 * typed — and on first paint, before flex has resolved the element's width,
 * that wrap is enormous.
 */
function useAutoGrow(fieldRef: RefObject<HTMLTextAreaElement | null>, value: string) {
    useLayoutEffect(() => {
        const field = fieldRef.current

        if (field === null) {
            return
        }

        field.style.height = 'auto'
        field.style.height = value === '' ? '' : `${field.scrollHeight}px`
    }, [fieldRef, value])
}

/**
 * The prompt input. Starts one line tall and grows only when the text actually
 * needs a second line, up to a cap, after which it scrolls — so an empty
 * composer carries no dead space above the toolbar.
 */
export function PromptField({
    fieldRef,
    onChange,
    onKeyDown,
    suggestions,
    value,
}: PromptFieldProps) {
    const id = useId()
    const watched = useAppActive()
    useAutoGrow(fieldRef, value)

    useShortcut(FOCUS_PROMPT, () => {
        if (isInFront(fieldRef.current)) {
            fieldRef.current?.focus()
        }
    })

    const still = typeof suggestions === 'string'
    const typed = useTypedPlaceholder({
        ...(still ? NOTHING_TYPED : suggestions),
        // A character every 55ms is a render every 55ms; there is no reason to
        // spend them while the window is behind something else.
        enabled: !still && value === '' && watched,
    })

    const handleChange = useCallback(
        (event: ChangeEvent<HTMLTextAreaElement>) => {
            onChange(event.target.value)
        },
        [onChange],
    )

    return (
        <>
            <label className="sr-only" htmlFor={id}>
                Prompt
            </label>
            <textarea
                className="max-h-40 min-h-9 flex-1 resize-none overflow-y-auto bg-transparent py-[0.4375rem] pe-2 text-[15px] leading-relaxed outline-none placeholder:text-muted"
                id={id}
                onChange={handleChange}
                onKeyDown={onKeyDown}
                placeholder={still ? suggestions : typed}
                ref={fieldRef}
                rows={1}
                value={value}
            />
        </>
    )
}
