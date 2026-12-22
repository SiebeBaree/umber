/**
 * Fitting a headline into a box by wrapping it, then by shrinking it.
 *
 * Lines break where a browser would break them in a box of `width`. The field
 * for editing a headline is such a box, so a word never moves when it opens.
 */
export interface TextStyle {
    readonly weight: number
    /** Space between letters, in em. */
    readonly tracking: number
    /** Distance between baselines, in em. */
    readonly leading: number
}

export type MeasureText = (text: string, size: number, style: TextStyle) => number

interface Box {
    readonly width: number
    readonly height: number
    /** The size to start from. */
    readonly size: number
}

export interface FittedText {
    readonly lines: readonly string[]
    readonly size: number
    /** The narrowest box that holds the text in as many lines, which evens them out. */
    readonly width: number
}

function wrapParagraph(
    paragraph: string,
    width: number,
    widthOf: (line: string) => number,
): readonly string[] {
    const lines: string[] = []
    let line = ''

    for (const word of paragraph.split(' ')) {
        const longer = line === '' ? word : `${line} ${word}`

        if (line !== '' && widthOf(longer) > width) {
            lines.push(line)
            line = word
        } else {
            line = longer
        }
    }

    lines.push(line)

    return lines
}

function wrapped(
    text: string,
    width: number,
    widthOf: (line: string) => number,
): readonly string[] {
    return text.split('\n').flatMap((paragraph) => wrapParagraph(paragraph, width, widthOf))
}

/** Enough halvings to land within a pixel on the widest board. */
const BALANCE_STEPS = 12

function balanced(
    text: string,
    count: number,
    widest: number,
    widthOf: (line: string) => number,
): number {
    let narrow = 0
    let wide = widest

    for (let step = 0; step < BALANCE_STEPS; step++) {
        const middle = (narrow + wide) / 2
        const lines = wrapped(text, middle, widthOf)

        if (lines.length > count || lines.some((line) => widthOf(line) > middle)) {
            narrow = middle
        } else {
            wide = middle
        }
    }

    return wide
}

/** Each step down is small enough that nobody sees the size jump while typing. */
const SHRINK = 0.98

function shrunk(text: string, box: Box, style: TextStyle, measure: MeasureText): FittedText {
    let { size } = box

    for (;;) {
        const current = size
        const widthOf = (line: string) => measure(line, current, style)
        const lines = wrapped(text, box.width, widthOf)
        const widest = Math.max(...lines.map((line) => widthOf(line)))

        if (widest <= box.width && lines.length * size * style.leading <= box.height) {
            const width = balanced(text, lines.length, box.width, widthOf)

            return { lines: wrapped(text, width, widthOf), size, width }
        }

        size *= SHRINK
    }
}

/**
 * A line less is worth this much of the size, because it saves a word left alone
 * on a line. Any more, and the boards of one kit stop matching.
 */
const WORTH_A_LINE = 0.93

export function fitText(
    text: string,
    box: Box,
    style: TextStyle,
    measure: MeasureText,
): FittedText {
    const fitted = shrunk(text, box, style, measure)
    const fewer = fitted.lines.length - 1

    if (fewer < text.split('\n').length) {
        return fitted
    }

    // Half a line of slack, so rounding never costs the line this asks for.
    const height = (fewer + 0.5) * fitted.size * WORTH_A_LINE * style.leading
    const tighter = shrunk(text, { ...box, height, size: fitted.size }, style, measure)

    return tighter.size >= fitted.size * WORTH_A_LINE ? tighter : fitted
}
