import { useLayoutEffect, useRef, type RefObject } from 'react'

import { prefersStill } from '../../lib/springs'

/**
 * A tile slides along its own row. On another one it comes up where it belongs,
 * because flying across the wall is a lot to look at.
 */
export function useRow(row: number): RefObject<HTMLDivElement | null> {
    const tile = useRef<HTMLDivElement>(null)
    const before = useRef(row)

    useLayoutEffect(() => {
        const { current: element } = tile
        const isMoved = before.current !== row
        before.current = row

        if (element === null || !isMoved || prefersStill() || element.closest('[data-still]')) {
            return
        }

        for (const slide of element.getAnimations()) {
            slide.finish()
        }

        // Under its neighbours, which still have to make way.
        element.animate([{ opacity: 0, zIndex: -1 }, { zIndex: -1 }], {
            duration: 300,
            easing: 'ease-out',
        })
    }, [row])

    return tile
}
