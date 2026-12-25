import type { Box, Size } from '../../lib/use-size'

/** The largest a picture can be inside a box, in the middle of it. */
function inside(box: Box, ratio: number): Box {
    const width = Math.min(box.width, box.height * ratio)
    const height = width / ratio

    return {
        x: box.x + (box.width - width) / 2,
        y: box.y + (box.height - height) / 2,
        width,
        height,
    }
}

/**
 * Lays pictures out as large as they go, in as many columns as that takes, with
 * a shorter last row in the middle. The first one says what shape the places have.
 */
export function gridOf(ratios: readonly number[], area: Size, gap: number): readonly Box[] {
    const count = ratios.length
    const [ratio = 1] = ratios

    const widthWith = (columns: number) => {
        const rows = Math.ceil(count / columns)

        return Math.min(
            (area.width - gap * (columns - 1)) / columns,
            ((area.height - gap * (rows - 1)) / rows) * ratio,
        )
    }

    // A tie goes to fewer columns, so nothing jumps over a rounding error.
    const columns = Array.from({ length: count }, (_, at) => at + 1).reduce(
        (best, next) => (widthWith(next) > widthWith(best) + 1 ? next : best),
        1,
    )
    const rows = Math.ceil(count / columns)
    const width = Math.max(0, widthWith(columns))
    const height = width / ratio
    const top = (area.height - rows * height - gap * (rows - 1)) / 2

    return ratios.map((own, at) => {
        const row = Math.floor(at / columns)
        const inRow = row === rows - 1 ? count - row * columns : columns
        const left = (area.width - inRow * width - gap * (inRow - 1)) / 2

        return inside(
            {
                x: left + (at % columns) * (width + gap),
                y: top + row * (height + gap),
                width,
                height,
            },
            own,
        )
    })
}
