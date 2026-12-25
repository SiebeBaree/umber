import { useRef, type PointerEvent as ReactPointerEvent } from 'react'

import { useLatest } from '../../lib/use-latest'
import type { Box } from '../../lib/use-size'
import { followPointer } from './follow-pointer'
import { useGalleryView } from './gallery-view'
import { drawLasso } from './lasso'
import { useCarry } from './use-carry'

/**
 * What the pointer can do on the wall besides clicking: carry a picture, or draw
 * a box around some. `find` says which pictures a box touches.
 */
export function useHands(find: (box: Box) => readonly string[]) {
    const lasso = useRef<HTMLDivElement>(null)
    const { selection, tab } = useGalleryView()
    const carry = useCarry()

    const sweep = useLatest((box: Box, before: readonly string[]) => {
        const next = new Set([...before, ...find(box)])

        if (next.size !== selection.ids.length || !selection.ids.every((id) => next.has(id))) {
            selection.replace(next)
        }
    })

    const onPointerDown = (event: ReactPointerEvent) => {
        const { button, clientX, clientY, target } = event

        if (button !== 0 || !(target instanceof Element)) {
            return
        }

        const pressed = target.closest<HTMLElement>('button')
        const id = pressed?.dataset.hold
        const picture = pressed?.parentElement?.querySelector<HTMLElement>('[data-picture]')
        const from = { clientX, clientY }

        if (id !== undefined && picture && tab !== 'deleted') {
            followPointer(from, () => carry(picture, id))
        } else if (pressed === null && lasso.current !== null) {
            const { current } = lasso
            const isMore = event.shiftKey || event.metaKey || event.ctrlKey
            const before = isMore ? selection.ids : []

            followPointer(from, () => drawLasso(current, from, (box) => sweep(box, before)))
        }
    }

    return { lasso, onPointerDown }
}
