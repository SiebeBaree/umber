import { layoutBold } from './layout-bold'
import { layoutCalm } from './layout-calm'
import { layoutClose } from './layout-close'
import type { BoardContent, BoardLayout, LayoutInput } from './layout-parts'

/**
 * Where everything goes on one board, in its real pixels. The preview and the
 * export both draw from this one answer, so they cannot differ.
 */

/** The looks a kit can take. Each has a layout of its own, not only a colour. */
export const DIRECTIONS = ['calm', 'bold', 'close'] as const

export type Direction = (typeof DIRECTIONS)[number]

const LAYOUTS: Readonly<
    Record<Direction, (input: LayoutInput, shot: BoardContent) => BoardLayout>
> = {
    calm: layoutCalm,
    bold: layoutBold,
    close: layoutClose,
}

export function layoutBoard(direction: Direction, input: LayoutInput): BoardLayout {
    const shot = input.boards[input.index]

    if (shot === undefined) {
        throw new Error(`The kit has no board ${input.index}`)
    }

    return LAYOUTS[direction](input, shot)
}
