import { Popover as PopoverPrimitive } from 'radix-ui'
import { useRef, type ComponentProps, type KeyboardEvent } from 'react'

import { cn } from '../../lib/cn'
import { keepFromShortcuts } from '../../lib/use-shortcut'

export const Popover = PopoverPrimitive.Root
export const PopoverTrigger = PopoverPrimitive.Trigger

type PanelProps = ComponentProps<typeof PopoverPrimitive.Content>

/** Where a panel opens, and what happens after it. */
export type PanelStand = Pick<
    PanelProps,
    'alignOffset' | 'avoidCollisions' | 'onCloseAutoFocus' | 'side' | 'sideOffset'
>

/** Up and Down walk through the rows, like in any menu. */
function walk(event: KeyboardEvent<HTMLElement>) {
    if (event.defaultPrevented || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) {
        return
    }

    const rows = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-row]:enabled')]
    const at = rows.findIndex((row) => row === document.activeElement)
    const by = event.key === 'ArrowDown' ? 1 : -1

    // A panel of text scrolls.
    if (rows.length === 0) {
        return
    }

    event.preventDefault()
    rows.at(at === -1 && by === -1 ? -1 : (at + by) % rows.length)?.focus()
}

/**
 * The panel that grows out of the button that opened it. The focus only goes back
 * to that button when the keyboard was on it. After a click it would hold on to
 * the keys, which are for the page.
 */
export function PopoverContent({
    className,
    collisionPadding = 12,
    sideOffset = 8,
    ...rest
}: PanelProps) {
    const isByKeyboard = useRef(false)

    return (
        <PopoverPrimitive.Portal>
            <PopoverPrimitive.Content
                className={cn(
                    'popup z-40 max-h-(--radix-popover-content-available-height) overflow-y-auto rounded-panel bg-white p-2 shadow-lift outline-none scrollbar-none',
                    className,
                )}
                collisionPadding={collisionPadding}
                onCloseAutoFocus={(event) => {
                    if (!isByKeyboard.current) {
                        event.preventDefault()
                    }
                }}
                onEscapeKeyDown={keepFromShortcuts}
                onKeyDown={walk}
                onOpenAutoFocus={() => {
                    isByKeyboard.current =
                        document.activeElement?.matches(':focus-visible') ?? false
                }}
                sideOffset={sideOffset}
                {...rest}
            />
        </PopoverPrimitive.Portal>
    )
}

/** One line of a popover that does something. Pass `aside` for what stands at its end. */
export function PopoverRow({
    aside,
    children,
    className,
    ...rest
}: ComponentProps<'button'> & { readonly aside?: string | undefined }) {
    return (
        <button
            className={cn(
                'press flex h-9.5 w-full min-w-55 items-center gap-2.5 rounded-control px-3 text-start hover:bg-fill focus-visible:bg-fill focus-visible:outline-none disabled:pointer-events-none disabled:opacity-45',
                className,
            )}
            data-row
            type="button"
            {...rest}
        >
            {children}
            {aside === undefined ? null : <span className="ms-auto text-soft">{aside}</span>}
        </button>
    )
}
