import { useLayoutEffect, useState, type RefObject } from 'react'

import type { Draft } from '../create/use-drafts'

/** How high one line of a prompt is. */
const LINE = 22

export function isOneLine(field: HTMLElement): boolean {
    return field.offsetHeight <= LINE
}

/**
 * Whether the words stand above the buttons instead of between them. There is
 * room for one picture and one line in between. Words that needed more stay
 * above until they are gone, so the bar does not go up and down while someone types.
 *
 * What a run was sent with is folded to one line, so its pictures keep their
 * room. It unfolds for whoever goes on with it, until they leave it as it was.
 */
export function useTall(field: RefObject<HTMLElement | null>, draft: Draft) {
    const { hasSentWords, pictures, place, words } = draft
    const [unfoldedAt, setUnfoldedAt] = useState<string | null>(null)
    const [wrappedAt, setWrappedAt] = useState<string | null>(null)
    const isFolded = hasSentWords && unfoldedAt !== place
    const isTall = pictures.length > 1 || (wrappedAt === place && !isFolded)

    // After every render, because a model with a longer name leaves less room for
    // the same words. It never sets anything twice.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    useLayoutEffect(() => {
        const { current: element } = field

        if (words === '') {
            setWrappedAt(null)
        } else if (!isTall && element !== null && !isOneLine(element)) {
            setWrappedAt(place)
        }
    })

    return {
        isFolded,
        isTall,
        fold: () => setUnfoldedAt(null),
        unfold: () => setUnfoldedAt(place),
    }
}
