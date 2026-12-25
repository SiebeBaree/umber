import {
    useCallback,
    useRef,
    type ChangeEvent,
    type KeyboardEvent,
    type Ref,
    type UIEvent,
} from 'react'

import { cn } from '../../lib/cn'
import type { SearchFilter } from './search-query'

/** Both layers of the field, which only line up while they are set in the same type. */
const TEXT_CLASSES = 'size-full whitespace-pre text-[15px] leading-10'

const INPUT_CLASSES = cn(
    TEXT_CLASSES,
    'block bg-transparent p-0 text-transparent caret-ink outline-none placeholder:text-muted/60',
)

/** The text again, with the words that filter in the accent. */
function ColouredText({
    filters,
    text,
}: {
    readonly text: string
    readonly filters: readonly SearchFilter[]
}) {
    return (
        <>
            {filters.map(({ end, start }, index) => (
                <span key={start}>
                    {text.slice(filters[index - 1]?.end ?? 0, start)}
                    <span className="text-accent">{text.slice(start, end)}</span>
                </span>
            ))}
            {text.slice(filters.at(-1)?.end ?? 0)}
        </>
    )
}

/** The filter that ends at the caret, give or take the space typed after it. */
function filterBefore(
    { selectionEnd, selectionStart, value }: HTMLInputElement,
    filters: readonly SearchFilter[],
): SearchFilter | undefined {
    if (selectionStart === null || selectionStart !== selectionEnd) {
        return undefined
    }

    return filters.find(
        ({ end }) => end <= selectionStart && value.slice(end, selectionStart).trim() === '',
    )
}

/**
 * Backspace takes a filter out whole. It is only selected here, so the browser's
 * own Backspace removes it and its own undo brings it back.
 */
function useWholeFilters(filters: readonly SearchFilter[]) {
    return useCallback(
        (event: KeyboardEvent<HTMLInputElement>) => {
            const input = event.currentTarget
            const plain = !event.metaKey && !event.altKey && !event.ctrlKey
            const filter = event.key === 'Backspace' ? filterBefore(input, filters) : undefined

            if (plain && filter !== undefined) {
                input.setSelectionRange(filter.start, input.selectionEnd)
            }
        },
        [filters],
    )
}

/** Text longer than the field scrolls inside the input, and the drawn words follow. */
function useDrawnText() {
    const drawn = useRef<HTMLDivElement | null>(null)

    const follow = useCallback((event: UIEvent<HTMLInputElement>) => {
        if (drawn.current !== null) {
            drawn.current.scrollLeft = event.currentTarget.scrollLeft
        }
    }, [])

    return { drawn, follow }
}

/**
 * The search field: plain text in which the words that filter are coloured. An
 * input cannot colour part of its own text, so its text is transparent and the
 * same words are drawn over it, in the same place.
 */
export function SearchField({
    filters,
    onChange,
    ref,
    text,
}: {
    readonly text: string
    readonly filters: readonly SearchFilter[]
    readonly onChange: (text: string) => void
    readonly ref: Ref<HTMLInputElement>
}) {
    const { drawn, follow } = useDrawnText()
    const onKeyDown = useWholeFilters(filters)

    const change = useCallback(
        (event: ChangeEvent<HTMLInputElement>) => {
            onChange(event.target.value)
        },
        [onChange],
    )

    return (
        <div className="relative h-10 min-w-0 flex-1">
            <input
                aria-label="Search the gallery"
                autoComplete="off"
                className={INPUT_CLASSES}
                onChange={change}
                onKeyDown={onKeyDown}
                onScroll={follow}
                placeholder="Search"
                ref={ref}
                spellCheck={false}
                type="text"
                value={text}
            />
            <div
                aria-hidden
                className={cn(TEXT_CLASSES, 'pointer-events-none absolute inset-0 overflow-hidden')}
                ref={drawn}
            >
                <ColouredText filters={filters} text={text} />
            </div>
        </div>
    )
}
