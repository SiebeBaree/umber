import { X } from 'lucide-react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { useCallback, useRef, type ComponentProps } from 'react'

import { cn } from '../../lib/cn'
import { keepFromShortcuts } from '../../lib/use-shortcut'

/**
 * A modal glass panel over a dimmed canvas. Like the dropdown menu, Radix keeps
 * a closing dialog mounted until its exit keyframe finishes, so both animations
 * live entirely in CSS.
 */

export const Dialog = DialogPrimitive.Root
export const DialogTrigger = DialogPrimitive.Trigger
export const DialogClose = DialogPrimitive.Close

/*
 * `pointer-events-none` while closed, on both the scrim and the panel: a
 * closing surface is unmounted only once its animation reports finishing, and
 * one that lingers past that would go on swallowing every click on the page
 * beneath it — the app would simply stop responding after a dialog closed.
 */
const OVERLAY_CLASSES = cn(
    'overlay-surface fixed inset-0 z-50 bg-ink/25',
    'data-[state=open]:scrim-enter data-[state=closed]:scrim-exit',
    'data-[state=closed]:pointer-events-none',
)

const CONTENT_CLASSES = cn(
    'overlay-surface glass-raised fixed top-1/2 left-1/2 z-50 flex w-[calc(100vw-3rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col rounded-3xl p-6',
    // Never taller than the window; a dialog that overflows scrolls a region
    // inside itself, which each dialog lays out for its own content.
    'max-h-[min(85vh,44rem)]',
    'data-[state=open]:dialog-enter data-[state=closed]:dialog-exit',
    'data-[state=closed]:pointer-events-none',
)

const CLOSE_CLASSES = cn(
    'tint-control absolute top-4 end-4 flex size-8 cursor-pointer items-center justify-center rounded-full text-muted outline-none hover:text-ink',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
)

export interface DialogContentProps extends ComponentProps<typeof DialogPrimitive.Content> {
    /**
     * Set false when the panel's own top-right corner is not glass — over a
     * picture the ✕ has nothing to sit on. Such a dialog owes the user a close
     * control of its own; Escape and click-outside are not enough on their own.
     */
    readonly showClose?: boolean | undefined
}

/** What has the keyboard now. For an item of a menu that is the button of the menu, which outlives it. */
function whoHasFocus(): Element | null {
    let focused = document.activeElement
    let menu = focused?.closest('[role="menu"]')

    while (menu) {
        focused = document.querySelector(`[id="${menu.getAttribute('aria-labelledby') ?? ''}"]`)
        menu = focused?.closest('[role="menu"]')
    }

    return focused
}

/**
 * Gives the keyboard back to whatever had it. Radix does so for a dialog with a
 * trigger of its own, and most dialogs here are opened by state instead.
 */
export function useReturnFocus({
    onCloseAutoFocus,
    onOpenAutoFocus,
}: Pick<DialogContentProps, 'onCloseAutoFocus' | 'onOpenAutoFocus'>) {
    const before = useRef<Element | null>(null)

    const remember = useCallback(
        (event: Event) => {
            before.current = whoHasFocus()
            onOpenAutoFocus?.(event)
        },
        [onOpenAutoFocus],
    )

    const giveBack = useCallback(
        (event: Event) => {
            onCloseAutoFocus?.(event)

            const { current } = before

            if (!event.defaultPrevented && current instanceof HTMLElement && current.isConnected) {
                event.preventDefault()
                current.focus()
            }
        },
        [onCloseAutoFocus],
    )

    return { onOpenAutoFocus: remember, onCloseAutoFocus: giveBack }
}

/**
 * The panel itself, with the scrim behind it and an ✕ in its corner. Radix
 * wires up focus trapping, Escape and click-outside; every dialog must render
 * a `DialogTitle` so the panel has an accessible name.
 */
export function DialogContent({
    children,
    className,
    showClose = true,
    ...rest
}: DialogContentProps) {
    const focus = useReturnFocus(rest)

    return (
        <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className={OVERLAY_CLASSES} />
            <DialogPrimitive.Content
                className={cn(CONTENT_CLASSES, className)}
                onEscapeKeyDown={keepFromShortcuts}
                {...rest}
                {...focus}
            >
                {children}
                {showClose ? (
                    <DialogPrimitive.Close asChild>
                        <button aria-label="Close" className={CLOSE_CLASSES} type="button">
                            <X aria-hidden className="size-4" />
                        </button>
                    </DialogPrimitive.Close>
                ) : null}
            </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
    )
}

export function DialogTitle({ className, ...rest }: ComponentProps<typeof DialogPrimitive.Title>) {
    return (
        <DialogPrimitive.Title
            // Padded away from the ✕ so a long title wraps instead of colliding.
            className={cn('pe-8 text-lg font-semibold tracking-tight', className)}
            {...rest}
        />
    )
}

export function DialogDescription({
    className,
    ...rest
}: ComponentProps<typeof DialogPrimitive.Description>) {
    return (
        <DialogPrimitive.Description
            className={cn('mt-1.5 text-sm leading-relaxed text-muted', className)}
            {...rest}
        />
    )
}
