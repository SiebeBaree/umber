import type { MouseEvent } from 'react'

/** For a button whose second press takes back the first one, or pays for it again: a double click counts as one. */
export function onSingleClick(act: () => void) {
    return ({ detail }: MouseEvent) => {
        if (detail < 2) {
            act()
        }
    }
}
