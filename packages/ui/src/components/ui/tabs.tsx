import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'

import { cn } from '../../lib/cn'

export interface Tab<Value extends string> {
    readonly value: Value
    readonly label: ReactNode
}

interface TabsProps<Value extends string> {
    /** What is being chosen, for a screen reader. */
    readonly label: string
    readonly tabs: readonly Tab<Value>[]
    readonly value: Value
    readonly onChange: (value: Value) => void
    readonly className?: string
}

/** How far each key goes. */
const STEPS: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1 }

/** The one that is so many further on. After the last one comes the first. */
function neighbour<Value extends string>(tabs: readonly Tab<Value>[], value: Value, by: number) {
    const at = tabs.findIndex((tab) => tab.value === value)

    return tabs[(at + by + tabs.length) % tabs.length]
}

/** Keeps the chosen one in view, and in focus while the arrows are what chooses. */
function useFollow(value: string) {
    const row = useRef<HTMLDivElement>(null)

    useEffect(() => {
        const chosen = row.current?.querySelector<HTMLElement>('[aria-selected=true]')
        chosen?.scrollIntoView({ block: 'nearest', inline: 'center' })

        if (row.current?.contains(document.activeElement) === true) {
            chosen?.focus()
        }
    }, [value])

    return row
}

/**
 * A row of words of which one is chosen. The highlight slides to it. Tab stops at
 * the chosen one, and the arrows go to the others.
 */
export function Tabs<Value extends string>({
    className,
    label,
    onChange,
    tabs,
    value,
}: TabsProps<Value>) {
    const row = useFollow(value)

    const onKeyDown = (event: KeyboardEvent) => {
        const step = STEPS[event.key]
        const next = step === undefined ? undefined : neighbour(tabs, value, step)

        if (next !== undefined) {
            event.preventDefault()
            // The arrows also walk through the pictures.
            event.stopPropagation()
            onChange(next.value)
        }
    }

    return (
        <div
            aria-label={label}
            className={cn('mark-scope flex gap-0.5', className)}
            ref={row}
            role="tablist"
        >
            {tabs.map((tab) => (
                <button
                    aria-selected={tab.value === value}
                    className={cn(
                        'press flex h-8.5 shrink-0 items-center rounded-control px-3.5 font-semibold whitespace-nowrap hover:text-ink data-over:bg-accent/14 data-over:text-accent',
                        tab.value === value ? 'mark-here text-ink' : 'text-soft',
                    )}
                    data-tab={tab.value}
                    key={tab.value}
                    onClick={() => onChange(tab.value)}
                    onKeyDown={onKeyDown}
                    role="tab"
                    tabIndex={tab.value === value ? 0 : -1}
                    type="button"
                >
                    <span className="max-w-50 truncate">{tab.label}</span>
                </button>
            ))}
            <span aria-hidden className="mark rounded-control bg-fill" />
        </div>
    )
}
