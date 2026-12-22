import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    type ChangeEvent,
    type KeyboardEvent,
    type UIEvent,
} from 'react'

import { cn } from '../../lib/cn'
import { toHex, type Colour } from './colour'
import { headlineBox } from './headline-box'
import type { PlacedText } from './layout-parts'
import { appType } from './render'

/** Stands in the empty field, and is what an empty headline is measured by. */
export const PLACEHOLDER = 'Headline'

/** Enough for one benefit, and short of what shrinks to small print. */
const MAX_LENGTH = 90

export interface HeadlineFieldProps {
    readonly placed: PlacedText
    /** Pixels of the page per pixel of the finished picture. */
    readonly scale: number
    readonly colour: Colour
    readonly value: string
    readonly onChange: (value: string) => void
    /** Enter, Escape and a click elsewhere all keep what is there. */
    readonly onDone: (byKey: boolean) => void
}

/**
 * The space between letters, in pixels of the page. System fonts set small type
 * a little wider than large type, so this takes back the difference. Without it
 * a line that fits the picture would break in the field.
 */
function spacingOf({ lines, size, style }: PlacedText, scale: number): number {
    const { measure } = appType()
    const text = lines.join(' ')
    const wider = measure(text, size * scale, style) - measure(text, size, style) * scale

    return style.tracking * size * scale - wider / Math.max(1, text.length)
}

/** Opens with the caret behind the last word, where a correction usually starts. */
function useCaretAtEnd() {
    const ref = useRef<HTMLTextAreaElement>(null)

    useEffect(() => {
        const field = ref.current

        field?.focus()
        field?.setSelectionRange(field.value.length, field.value.length)
    }, [])

    return ref
}

/**
 * The caret is taller than these tight lines, and a word that starts a new line
 * gets there before the box has grown. The browser would scroll to it.
 */
function stayPut(event: UIEvent<HTMLTextAreaElement>) {
    event.currentTarget.scrollTop = 0
}

/** Losing focus is what ends the writing, so every way out goes through one door. */
function useLeave(onDone: HeadlineFieldProps['onDone']) {
    const byKey = useRef(false)

    const onKeyDown = useCallback((event: KeyboardEvent<HTMLTextAreaElement>) => {
        const enter = event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing

        if (enter || event.key === 'Escape') {
            event.preventDefault()
            byKey.current = true
            event.currentTarget.blur()
        }
    }, [])
    const onBlur = useCallback(() => {
        onDone(byKey.current)
    }, [onDone])

    return { onKeyDown, onBlur }
}

/**
 * Lies exactly over the place where the canvas draws the headline, in the same
 * type. The canvas leaves its own out for as long as this is open.
 */
export function HeadlineField(props: HeadlineFieldProps) {
    const { colour, onChange, onDone, placed, scale, value } = props
    const ref = useCaretAtEnd()
    const leave = useLeave(onDone)

    const change = useCallback(
        (event: ChangeEvent<HTMLTextAreaElement>) => {
            onChange(event.target.value)
        },
        [onChange],
    )

    const style = useMemo(() => {
        const box = headlineBox(placed, scale)
        const fontSize = placed.size * scale

        return {
            ...box,
            // The tail of a letter on the last line hangs out of lines this tight.
            height: box.height + fontSize * 0.25,
            color: toHex(colour),
            fontSize,
            fontWeight: placed.style.weight,
            letterSpacing: spacingOf(placed, scale),
            lineHeight: placed.style.leading,
        }
    }, [colour, placed, scale])

    return (
        <textarea
            aria-label="Headline"
            className={cn(
                'absolute resize-none overflow-hidden bg-transparent p-0 outline-none placeholder:text-current placeholder:opacity-35',
                placed.align === 'center' && 'text-center',
            )}
            maxLength={MAX_LENGTH}
            onChange={change}
            onScroll={stayPut}
            placeholder={PLACEHOLDER}
            ref={ref}
            spellCheck={false}
            style={style}
            value={value}
            {...leave}
        />
    )
}
