import { isLandscape, outerRatio, type Size } from './devices'
import type { MeasureText, TextStyle } from './fit-text'
import {
    deviceAt,
    isBeside,
    placeText,
    rowsOf,
    typeSize,
    type BoardContent,
    type BoardLayout,
    type LayoutInput,
    type PlacedDevice,
    type PlacedText,
    type TextBox,
} from './layout-parts'

/** Full colour: heavy type over leaning devices that run on from one board into the next. */

const STYLE: TextStyle = { weight: 800, tracking: -0.032, leading: 0.95 }

const LEAN = (12 * Math.PI) / 180

function headline(
    text: string,
    box: Omit<TextBox, 'align' | 'growth' | 'style'>,
    measure: MeasureText,
): PlacedText | null {
    return text === ''
        ? null
        : placeText(text, { ...box, style: STYLE, align: 'left', growth: 1.5 }, measure)
}

/**
 * A leaning device by its centre and the height its highest corner reaches. One
 * that ends before the board does hangs in the middle of what is left.
 */
function leaning(
    board: number,
    shot: BoardContent,
    place: { readonly centre: number; readonly top: number; readonly width: number },
    floor: number,
): PlacedDevice {
    const height = place.width * outerRatio(shot)
    const reach = (height * Math.cos(LEAN) + place.width * Math.sin(LEAN)) / 2
    const spare = Math.max(0, floor - place.top - 2 * reach)

    return {
        ...deviceAt(board, shot, {
            x: place.centre - place.width / 2,
            y: place.top + reach - height / 2 + spare / 2,
            width: place.width,
        }),
        angle: LEAN,
    }
}

/** What the headline of a stacked board may take up, above its device. */
function zoneOf(size: Size) {
    const type = typeSize(size, 0.108)

    return { y: size.height * 0.05, height: rowsOf(size) * type * STYLE.leading, size: type }
}

/** A board of another shape does not run on into the next one. */
function runsOn(shot: BoardContent, next: BoardContent | undefined): next is BoardContent {
    return next !== undefined && isLandscape(next) === isLandscape(shot)
}

/**
 * The device of a stacked board. It hangs over the right edge, so it stays below
 * the headline of the next board as well as its own.
 */
function hanging({ boards, size }: LayoutInput, board: number, shot: BoardContent): PlacedDevice {
    const { height, width } = size
    const zone = zoneOf(size)
    const next = boards[board + 1]
    const isBare = shot.headline === '' && !(runsOn(shot, next) && next.headline !== '')
    const top = isBare ? height * 0.08 : zone.y + zone.height + height * 0.015
    const ratio = outerRatio(shot)
    const outer = Math.min(width * 0.8, ((height - top) * 1.6) / ratio)
    const reach = (outer * (Math.cos(LEAN) + ratio * Math.sin(LEAN))) / 2
    // Far enough over the edge to be seen on the next board. Less would look like a mistake there.
    const centre = Math.max(width * 0.62, width * 1.14 - reach)

    return leaning(board, shot, { centre, top, width: outer }, height)
}

/** The rest of the device before this one. */
function carriedOver(input: LayoutInput, shot: BoardContent): readonly PlacedDevice[] {
    const { boards, index, size } = input
    const before = boards[index - 1]

    if (before === undefined || !runsOn(before, shot)) {
        return []
    }

    const device = hanging(input, index - 1, before)

    return [{ ...device, x: device.x - size.width }]
}

function stacked(input: LayoutInput, shot: BoardContent): BoardLayout {
    const { index, measure, size } = input

    return {
        size,
        headline: headline(
            shot.headline,
            { ...zoneOf(size), x: size.width * 0.075, width: size.width * 0.86, anchor: 'top' },
            measure,
        ),
        devices: [...carriedOver(input, shot), hanging(input, index, shot)],
    }
}

/** How many devices fit in the half of a wide board that the text leaves free. */
const IN_A_ROW = 3

function beside({ boards, index, measure, size }: LayoutInput, shot: BoardContent): BoardLayout {
    const { height, width } = size
    const outer = Math.min(width * 0.32, (height * 1.2) / outerRatio(shot))
    const first = shot.headline === '' ? 0.36 : 0.7
    // One that lies would be tiny at this width.
    const upright = boards.flatMap((next, board) => (isLandscape(next) ? [] : [{ board, next }]))
    const following = [
        ...upright.filter(({ board }) => board >= index),
        ...upright.filter(({ board }) => board < index),
    ].slice(0, IN_A_ROW)

    return {
        size,
        headline: headline(
            shot.headline,
            {
                x: width * 0.06,
                y: height * 0.09,
                width: width * 0.42,
                height: height * 0.82,
                size: typeSize(size, 0.107),
                anchor: 'middle',
            },
            measure,
        ),
        devices: following.map(({ board, next }, step) =>
            leaning(
                board,
                next,
                {
                    centre: width * first + step * outer * 1.14,
                    top: height * (0.08 * step - 0.12),
                    width: outer,
                },
                height,
            ),
        ),
    }
}

export function layoutBold(input: LayoutInput, shot: BoardContent): BoardLayout {
    return isBeside(input.size, shot) ? beside(input, shot) : stacked(input, shot)
}
