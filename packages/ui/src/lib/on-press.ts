import type { MouseEvent } from 'react'

/**
 * For a button that only shows something else, like a tab. It answers when the
 * button goes down instead of a tenth of a second later when it comes up. The
 * keyboard and screen readers only ever send a click, one without a `detail`.
 */
export function onPress(act: () => void) {
    return {
        onMouseDown: (event: MouseEvent) => {
            if (event.button === 0) {
                // The focus is for the page that comes up, not for the button.
                event.preventDefault()
                act()
            }
        },
        onClick: ({ detail }: MouseEvent) => {
            if (detail === 0) {
                act()
            }
        },
    }
}
