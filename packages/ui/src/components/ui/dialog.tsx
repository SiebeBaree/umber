import { Dialog as DialogPrimitive } from 'radix-ui'
import { useRef, type ComponentProps } from 'react'

import { cn } from '../../lib/cn'
import { keepFromShortcuts } from '../../lib/use-shortcut'

/**
 * A question that cannot wait, over whatever is on screen. There is one: an agent
 * that wants to spend money. Anything else has a place on the page itself.
 */
export const Dialog = DialogPrimitive.Root
export const DialogTitle = DialogPrimitive.Title
export const DialogDescription = DialogPrimitive.Description

export function DialogContent({
    className,
    ...rest
}: Omit<ComponentProps<typeof DialogPrimitive.Content>, 'onCloseAutoFocus' | 'onOpenAutoFocus'>) {
    const interrupted = useRef<Element | null>(null)

    return (
        <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="fixed inset-0 z-50 grid animate-appear place-items-center bg-deep/35">
                <DialogPrimitive.Content
                    className={cn(
                        'w-[min(420px,100vw-3rem)] animate-open rounded-panel bg-white p-5 shadow-lift outline-none',
                        className,
                    )}
                    data-question
                    onCloseAutoFocus={(event) => {
                        event.preventDefault()

                        // Whoever was typing goes on with that.
                        if (interrupted.current instanceof HTMLElement) {
                            interrupted.current.focus()
                        }
                    }}
                    onEscapeKeyDown={keepFromShortcuts}
                    onOpenAutoFocus={(event) => {
                        interrupted.current = document.activeElement
                        event.preventDefault()

                        // On the panel itself: a Space or Enter meant for a prompt must not answer.
                        if (event.currentTarget instanceof HTMLElement) {
                            event.currentTarget.focus()
                        }
                    }}
                    {...rest}
                />
            </DialogPrimitive.Overlay>
        </DialogPrimitive.Portal>
    )
}
