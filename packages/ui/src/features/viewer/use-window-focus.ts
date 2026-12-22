import { useCallback, useEffect, type RefObject } from 'react'

import { useReturnFocus } from '../../components/ui/dialog'

/** The keyboard belongs to the picture, and not to the first button there is. */
function focusWindow(event: Event) {
    event.preventDefault()

    if (event.currentTarget instanceof HTMLElement) {
        event.currentTarget.focus()
    }
}

/**
 * Who has the keyboard: the viewer as it opens and after its composer, and what
 * it was opened from once it closes. Spread the result on the dialog's content.
 */
export function useWindowFocus(
    windowRef: RefObject<HTMLElement | null>,
    openedId: string,
    editing: boolean,
) {
    useEffect(() => {
        if (!editing && document.activeElement === document.body) {
            windowRef.current?.focus()
        }
    }, [editing, windowRef])

    const giveBack = useCallback(
        (event: Event) => {
            // The wall may have been laid out anew since, with another tile for the same picture.
            const tile = document.querySelector<HTMLElement>(
                `[data-creation-id="${openedId}"] button`,
            )

            // After Reuse the prompt has the keyboard already, and keeps it.
            if (document.activeElement !== document.body) {
                event.preventDefault()
            } else if (tile !== null) {
                event.preventDefault()
                tile.focus()
            }
        },
        [openedId],
    )

    return useReturnFocus({ onCloseAutoFocus: giveBack, onOpenAutoFocus: focusWindow })
}
