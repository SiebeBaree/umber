import { useCallback, useEffect, type MouseEvent, type RefObject } from 'react'

import { useReturnFocus } from '../../components/ui/dialog'

/** The keyboard belongs to the picture, and not to the first button there is. */
function focusWindow(event: Event) {
    event.preventDefault()

    if (event.currentTarget instanceof HTMLElement) {
        event.currentTarget.focus()
    }
}

/** A click leaves the keyboard where it was, so Space still plays the clip after one on the heart. */
function keepFocus(event: MouseEvent) {
    if (event.target instanceof Element && event.target.closest('a, button') !== null) {
        event.preventDefault()
    }
}

/**
 * Who has the keyboard: the viewer as it opens and after its composer, and what
 * it was opened from once it closes. Spread the result on the dialog's content.
 */
export function useWindowFocus(
    windowRef: RefObject<HTMLElement | null>,
    openedId: string,
    currentId: string,
    editing: boolean,
) {
    useEffect(() => {
        if (!editing && document.activeElement === document.body) {
            windowRef.current?.focus()
        }
    }, [editing, windowRef])

    const giveBack = useCallback(
        (event: Event) => {
            // The wall may have been laid out anew since, with another tile for the same
            // picture, or with none for one that was deleted.
            const tile = [openedId, currentId]
                .map((id) => document.querySelector(`[data-creation-id="${id}"] button`))
                .find((button) => button instanceof HTMLElement)

            // After Reuse the prompt has the keyboard already, and keeps it.
            if (document.activeElement !== document.body) {
                event.preventDefault()
            } else if (tile !== undefined) {
                event.preventDefault()
                tile.focus()
            }
        },
        [currentId, openedId],
    )

    return {
        ...useReturnFocus({ onCloseAutoFocus: giveBack, onOpenAutoFocus: focusWindow }),
        onMouseDown: keepFocus,
    }
}
