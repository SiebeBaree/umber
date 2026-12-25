import type { Box } from '../../lib/use-size'
import type { Follower } from './follow-pointer'

/** How close to the top or the bottom the pointer makes the wall scroll, and how fast per pixel. */
const EDGE = 60
const SPEED = 0.3

/** How far to scroll this frame for a pointer at this height. */
function creep(y: number, { bottom, top }: DOMRect): number {
    return (Math.min(0, y - top - EDGE) + Math.max(0, y - bottom + EDGE)) * SPEED
}

/** A box between two corners. */
function between(a: Pick<Box, 'x' | 'y'>, b: Pick<Box, 'x' | 'y'>): Box {
    return {
        x: Math.min(a.x, b.x),
        y: Math.min(a.y, b.y),
        width: Math.abs(a.x - b.x),
        height: Math.abs(a.y - b.y),
    }
}

/**
 * Follows a box that is drawn over the wall. It scrolls along near the edges,
 * which is why it looks again every frame for as long as it is drawn.
 */
export function drawLasso(
    lasso: HTMLElement,
    { clientX, clientY }: Pick<PointerEvent, 'clientX' | 'clientY'>,
    sweep: (box: Box) => void,
): Follower {
    const wall = lasso.parentElement ?? lasso
    const scroller = wall.parentElement ?? wall
    const onWall = (x: number, y: number) => {
        const origin = wall.getBoundingClientRect()

        return { x: x - origin.x, y: y - origin.y }
    }
    const start = onWall(clientX, clientY)
    let pointer = { x: clientX, y: clientY }
    let next = 0

    const look = () => {
        scroller.scrollTop += creep(pointer.y, scroller.getBoundingClientRect())
        const box = between(start, onWall(pointer.x, pointer.y))

        lasso.style.translate = `${box.x}px ${box.y}px`
        lasso.style.width = `${box.width}px`
        lasso.style.height = `${box.height}px`
        lasso.hidden = false
        sweep(box)
        next = requestAnimationFrame(look)
    }

    look()

    return {
        move: ({ clientX: x, clientY: y }) => {
            pointer = { x, y }
        },
        end: () => {
            cancelAnimationFrame(next)
            lasso.hidden = true
        },
    }
}
