import { isLandscape, outerRatio, type Size } from './devices'
import { fitText, type MeasureText, type TextStyle } from './fit-text'

/** What the three layouts are made of. All lengths are pixels of the finished board. */

/** What a layout needs to know about a board. */
export interface BoardContent extends Size {
    /** Empty means no headline. */
    readonly headline: string
}

export interface LayoutInput {
    /** The whole row, because a device can run over into the next board. */
    readonly boards: readonly BoardContent[]
    readonly index: number
    readonly size: Size
    readonly measure: MeasureText
}

export interface PlacedDevice {
    /** Whose screenshot is on it. */
    readonly board: number
    /** The outside of the device before it is turned. */
    readonly x: number
    readonly y: number
    readonly width: number
    readonly height: number
    /** Radians, around its centre. */
    readonly angle: number
    /** From where to where, down the board, the device fades into the background. */
    readonly fade?: { readonly from: number; readonly to: number }
}

export interface PlacedText {
    readonly lines: readonly string[]
    /** The box around the text. Its lines fill it exactly. */
    readonly x: number
    readonly y: number
    readonly width: number
    readonly height: number
    readonly size: number
    readonly style: TextStyle
    readonly align: 'left' | 'center'
}

export interface BoardLayout {
    readonly size: Size
    /** Back to front. */
    readonly devices: readonly PlacedDevice[]
    readonly headline: PlacedText | null
}

/** Text beside the device rather than above it: a wide board with an upright screen. */
export function isBeside(size: Size, shot: Size): boolean {
    return size.width / size.height > 1.2 && !isLandscape(shot)
}

/**
 * The size type starts from. A geometric mean, so that a tall board and a wide
 * one of the same area carry type of the same weight.
 */
export function typeSize({ height, width }: Size, share: number): number {
    return Math.sqrt(width * height) * share
}

/** How many lines of headline a board leaves room for. */
export function rowsOf({ height, width }: Size): number {
    return height / width > 1.6 ? 3 : 2
}

/** An upright device this wide, as high as its screenshot makes it. */
export function deviceAt(
    board: number,
    shot: Size,
    place: { readonly x: number; readonly y: number; readonly width: number },
): PlacedDevice {
    return { ...place, board, height: place.width * outerRatio(shot), angle: 0 }
}

export interface TextBox {
    readonly x: number
    readonly y: number
    readonly width: number
    readonly height: number
    /** The size it starts at. Text that does not fit shrinks from here. */
    readonly size: number
    readonly style: TextStyle
    readonly align: PlacedText['align']
    /** Where the text sits in the box when it does not fill it. */
    readonly anchor: 'top' | 'middle' | 'bottom'
    /**
     * How many times its size a short name may grow to fill the line. One word at
     * the size of a sentence leaves a hole.
     */
    readonly growth: number
}

/** Text that could only grow by less is a sentence, and keeps the size of the other boards. */
const SHORT = 1.25

const ANCHORS = { top: 0, middle: 0.5, bottom: 1 } as const

export function placeText(text: string, box: TextBox, measure: MeasureText): PlacedText {
    const large = box.size * box.growth
    const line = { width: box.width, height: large * box.style.leading, size: large }
    const oneLine = fitText(text, line, box.style, measure)
    const start = oneLine.size > box.size * SHORT ? oneLine.size : box.size
    const { lines, size, width } = fitText(text, { ...box, size: start }, box.style, measure)
    const height = lines.length * size * box.style.leading

    return {
        lines,
        size,
        width,
        height,
        x: box.align === 'left' ? box.x : box.x + (box.width - width) / 2,
        y: box.y + (box.height - height) * ANCHORS[box.anchor],
        style: box.style,
        align: box.align,
    }
}
