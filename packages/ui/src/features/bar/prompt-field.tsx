import { useLayoutEffect, useRef, type KeyboardEvent, type RefObject } from 'react'

import { cn } from '../../lib/cn'
import { isFocusFree } from '../../lib/focus'
import { prefersStill } from '../../lib/springs'
import type { Composer } from '../create/use-composer'
import { isOneLine } from './use-tall'

/**
 * The words stand above the buttons in a tall bar and between them in a low one.
 * They cannot be in two places at once, so they slide from the one to the other.
 * More than a line of them would slide over the buttons, and is there at once.
 */
function useSlide(field: RefObject<HTMLTextAreaElement | null>) {
    const last = useRef<{ readonly x: number; readonly y: number }>(null)

    const slide = () => {
        const { current: element } = field
        const { current: before } = last

        if (element === null) {
            return
        }

        const { offsetLeft: x, offsetTop: y } = element
        const hasMoved = before !== null && (before.x !== x || before.y !== y)
        last.current = { x, y }

        if (hasMoved && isOneLine(element) && !prefersStill()) {
            element.animate(
                { transform: [`translate(${before.x - x}px, ${before.y - y}px)`, 'none'] },
                { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
            )
        }
    }

    // The bar can still turn out to need another shape in this very update.
    useLayoutEffect(() => queueMicrotask(slide))
}

/**
 * Enter sends and Shift+Enter breaks the line. In an empty field, Up brings the
 * last prompt back and Backspace lets go of the last picture.
 */
function onKey(
    event: KeyboardEvent,
    { assets, choices, draft, source }: Composer,
    onSend: () => void,
) {
    const isModified = event.shiftKey || event.metaKey || event.ctrlKey || event.altKey
    const isEmpty = draft.words === ''
    const lastPicture = draft.pictures.at(-1)
    const canRecall = source === undefined && choices.lastPrompt !== ''

    // Enter also confirms a word in a Japanese, Chinese or Korean input method.
    if (event.nativeEvent.isComposing || isModified) {
        return
    }

    if (event.key === 'Enter') {
        event.preventDefault()

        // Held down, it would order the same thing again and again.
        if (!event.repeat) {
            onSend()
        }
    } else if (event.key === 'ArrowUp' && isEmpty && canRecall) {
        event.preventDefault()
        draft.change({ words: choices.lastPrompt })
    } else if (event.key === 'Backspace' && isEmpty && lastPicture !== undefined) {
        assets.remove(lastPicture.id)
    }
}

interface PromptFieldProps {
    readonly field: RefObject<HTMLTextAreaElement | null>
    readonly composer: Composer
    readonly placeholder: string
    /** Shows one line of the words, however many there are. */
    readonly isFolded: boolean
    /** The keyboard went away, and not to something else in the bar. */
    readonly onFold: () => void
    /** Someone goes on with the words. */
    readonly onUnfold: () => void
    readonly onSend: () => void
    /** Where it stands in the bar. */
    readonly className: string
}

/**
 * Where the words go. The space around them is outside the field, so they scroll
 * between its edges. In a bar that still grows they never run over what is under them.
 */
export function PromptField(props: PromptFieldProps) {
    const { className, composer, field, isFolded, onFold, onSend, onUnfold, placeholder } = props
    const { change, hasSentWords, words } = composer.draft
    useSlide(field)

    return (
        <label className={cn('min-w-0 [clip-path:inset(-100vh_-100vw_0)]', className)}>
            <textarea
                aria-label="Prompt"
                className={cn(
                    'block field-sizing-content max-h-44 w-full translate-x-(--dx) translate-y-(--dy) resize-none text-prompt scrollbar-none',
                    isFolded && 'h-5.5 overflow-hidden text-ellipsis whitespace-nowrap',
                )}
                data-untouched={hasSentWords || undefined}
                dir="auto"
                onBlur={({ relatedTarget, target }) => {
                    // Folded, it went along with the caret to the end of the words.
                    target.scrollLeft = 0

                    // Another window only borrows the keyboard.
                    if (relatedTarget === null && isFocusFree()) {
                        onFold()
                    }
                }}
                onChange={({ target }) => {
                    onUnfold()
                    change({ words: target.value })
                }}
                onClick={onUnfold}
                onKeyDown={(event) => onKey(event, composer, onSend)}
                placeholder={placeholder}
                ref={field}
                rows={1}
                spellCheck={false}
                value={words}
            />
        </label>
    )
}
