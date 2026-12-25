import type { Box } from '../../lib/use-size'

/** How high a row is meant to be, and how much higher the last one may get. */
const HEIGHT = 186
const HIGHEST = HEIGHT * 1.12

export const GAP = 10

export interface Place extends Box {
    readonly row: number
}

interface Layout {
    readonly boxes: readonly Place[]
    readonly height: number
}

/**
 * Fills rows from side to side with pictures of the same height, every one of
 * them whole. `ratios` say how wide each is for its height.
 */
export function justify(ratios: readonly number[], width: number): Layout {
    const boxes: Place[] = []
    let top = 0
    let rows = 0
    let row: number[] = []

    const heightOf = (shapes: readonly number[]) =>
        (width - GAP * (shapes.length - 1)) / shapes.reduce((sum, ratio) => sum + ratio, 0)

    const finish = () => {
        const height = Math.min(HIGHEST, heightOf(row))
        let left = 0

        for (const ratio of row) {
            boxes.push({ row: rows, x: left, y: top, width: height * ratio, height })
            left += height * ratio + GAP
        }

        top += height + GAP
        rows += 1
        row = []
    }

    for (const ratio of ratios) {
        row.push(ratio)

        if (heightOf(row) <= HEIGHT) {
            finish()
        }
    }

    if (row.length > 0) {
        finish()
    }

    return { boxes, height: Math.max(0, top - GAP) }
}

/** Whether two places touch. */
export function overlaps(a: Box, b: Box): boolean {
    return (
        a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
    )
}
