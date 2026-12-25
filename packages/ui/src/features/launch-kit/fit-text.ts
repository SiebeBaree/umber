/**
 * Fitting a headline into a box by wrapping it, then by shrinking it.
 *
 * Lines end at a space, where a browser would end them in a box of `width`. The
 * field for editing a headline is such a box, so a word never moves when it opens.
 *
 * A language without spaces breaks between its words. A browser would cut those
 * in two, so there a few letters can change lines while the field is open.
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

interface FittedText {
    readonly lines: readonly string[]
    readonly size: number
    /** The narrowest box that holds the text in as many lines, which evens them out. */
    readonly width: number
}

const WORDS = new Intl.Segmenter(undefined, { granularity: 'word' })

/** The scripts that put no space between words, with their punctuation and full width letters. */
const UNSPACED =
    /[\p{Script=Han}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}\u3000-\u30FF\uFF01-\uFF9F]/u

/** The space between two words, also the wide one. It goes with the word after it. */
const GAP = /^[ \u3000]+/u

/** Ends no line: brackets and quotes that open, and a gap. */
const OPENS = /[\p{Ps}\p{Pi}"' \u3000]$/u

/**
 * Starts no line: other punctuation, repeat and length marks, the small kana, and
 * a word of one hiragana, which is a particle of the word before it.
 */
const FOLLOWS =
    /^(?:(?![\p{Ps}\p{Pi}])[\p{P}\p{Lm}]|[ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ]|[ぁ-ん]$)/u

function mayBreak(before: string, after: string): boolean {
    return (
        GAP.test(after) ||
        ((UNSPACED.test(before) || UNSPACED.test(after)) &&
            !OPENS.test(before) &&
            !FOLLOWS.test(after))
    )
}

/** Cuts a paragraph wherever a line may end: at its spaces, or between words that have none. */
function piecesOf(paragraph: string): readonly string[] {
    const pieces: string[] = []
    let piece = ''
    let before = ''

    for (const { segment } of WORDS.segment(paragraph)) {
        if (mayBreak(before, segment)) {
            pieces.push(piece)
            piece = ''
        }

        piece += segment
        before = segment
    }

    return [...pieces, piece]
}

/** A text by its paragraphs, each one cut into the pieces that stay whole. */
type Pieces = readonly (readonly string[])[]

function wrapParagraph(
    pieces: readonly string[],
    width: number,
    widthOf: (line: string) => number,
): readonly string[] {
    const lines: string[] = []
    let line = ''

    for (const piece of pieces) {
        const start = piece.replace(GAP, '')
        const longer = line === '' ? start : line + piece

        if (line !== '' && widthOf(longer) > width) {
            lines.push(line)
            line = start
        } else {
            line = longer
        }
    }

    lines.push(line)

    return lines
}

function wrapped(
    text: Pieces,
    width: number,
    widthOf: (line: string) => number,
): readonly string[] {
    return text.flatMap((pieces) => wrapParagraph(pieces, width, widthOf))
}

/** Enough halvings to land within a pixel on the widest board. */
const BALANCE_STEPS = 12

function balanced(
    text: Pieces,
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

function shrunk(text: Pieces, box: Box, style: TextStyle, measure: MeasureText): FittedText {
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
    const pieces = text.split('\n').map((paragraph) => piecesOf(paragraph))
    const fitted = shrunk(pieces, box, style, measure)
    const fewer = fitted.lines.length - 1

    if (fewer < pieces.length) {
        return fitted
    }

    // Half a line of slack, so rounding never costs the line this asks for.
    const height = (fewer + 0.5) * fitted.size * WORTH_A_LINE * style.leading
    const tighter = shrunk(pieces, { ...box, height, size: fitted.size }, style, measure)

    return tighter.size >= fitted.size * WORTH_A_LINE ? tighter : fitted
}
