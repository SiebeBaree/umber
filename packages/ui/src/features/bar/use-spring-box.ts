import { motionValue } from 'motion/react'
import { useLayoutEffect, useRef } from 'react'

import { moveTogether, SPRINGS, type Spring } from '../../lib/springs'

/** In the middle of an empty page, at the bottom of any other, or below the window. */
export type Stand = 'centre' | 'bottom' | 'away'

/** How far down the window the top of the bar is on an empty page, as a part of its height. */
export const CENTRE = 0.3375

/** Between a bar at the bottom and the edge of the window. */
const MARGIN = 18

/** Far enough down to take its shadow along. */
const OUT_OF_SIGHT = 30

/** A size, and how far its lower edge is above that of the window. */
interface Box {
    readonly width: number
    readonly height: number
    readonly bottom: number
}

/** Where a box around this belongs. */
function boxOf({ offsetHeight: height, offsetWidth: width }: HTMLElement, stand: Stand): Box {
    const bottom = {
        centre: window.innerHeight - Math.round(window.innerHeight * CENTRE) - height,
        bottom: MARGIN,
        away: -height - OUT_OF_SIGHT,
    }[stand]

    return { width, height, bottom }
}

function isSame(a: Box, b: Box): boolean {
    return a.width === b.width && a.height === b.height && a.bottom === b.bottom
}

/**
 * The box is a window on its content that opens and closes around the middle. Two
 * numbers on it, `--dx` and `--dy`, say how much of the content is still cut off
 * at the sides and the top, for the parts that go along with the edges.
 */
function drawBox(box: HTMLElement, now: Box, target: Box, isMoving: boolean) {
    const left = (window.innerWidth - now.width) / 2

    box.style.width = `${now.width}px`
    box.style.height = `${now.height}px`
    box.style.transform = `translate(${isMoving ? left : Math.round(left)}px, ${-now.bottom}px)`
    box.style.setProperty('--dx', `${(target.width - now.width) / 2}px`)
    box.style.setProperty('--dy', `${target.height - now.height}px`)
}

/**
 * Gives a box the size of what is in it, on springs. The content has its final
 * size at once, so it never wraps again on the way.
 */
function springBox(box: HTMLElement, content: HTMLElement) {
    const now = { width: motionValue(0), height: motionValue(0), bottom: motionValue(0) }
    let target: Box = { width: 0, height: 0, bottom: 0 }
    let stand: Stand | null = null

    const draw = () => {
        const { bottom, height, width } = now
        const seen = { width: width.get(), height: height.get(), bottom: bottom.get() }

        drawBox(box, seen, target, width.isAnimating())
    }
    const { send, stop } = moveTogether(now, draw)

    /** Sends the box to where it belongs. Without a spring it is there at once. */
    const arrange = (along: Spring | null) => {
        const next = stand === null ? target : boxOf(content, stand)

        if (isSame(next, target) && along !== null) {
            return
        }

        target = next
        void send(target, along ?? SPRINGS.barGrow, { still: along === null })
        draw()
    }

    const onResize = () => arrange(null)
    const observer = new ResizeObserver(() => arrange(SPRINGS.barGrow))
    observer.observe(content)
    window.addEventListener('resize', onResize)

    return {
        /** The first time it is there at once, and out of sight it takes its new size at once. */
        place: (next: Stand) => {
            if (stand === null || (stand === 'away' && !now.bottom.isAnimating())) {
                stand ??= next
                arrange(null)
            }

            stand = next
            arrange(SPRINGS.barMove)
        },
        stop: () => {
            stop()
            observer.disconnect()
            window.removeEventListener('resize', onResize)
        },
    }
}

/**
 * Keeps an element at its place and at the size of its content, see above.
 * `holds` says what is in it, so changing that counts as a move and not as growing.
 */
export function useSpringBox(stand: Stand, holds: string) {
    const boxRef = useRef<HTMLDivElement>(null)
    const contentRef = useRef<HTMLDivElement>(null)
    const spring = useRef<ReturnType<typeof springBox> | null>(null)

    useLayoutEffect(() => {
        const { current: box } = boxRef
        const { current: content } = contentRef

        if (box === null || content === null) {
            return
        }

        const made = springBox(box, content)
        spring.current = made

        return () => {
            made.stop()
            spring.current = null
        }
    }, [])

    useLayoutEffect(() => {
        spring.current?.place(stand)
    }, [stand, holds])

    return { boxRef, contentRef }
}
