import { outerRatio } from './devices'
import type { TextStyle } from './fit-text'
import {
    deviceAt,
    isBeside,
    placeText,
    rowsOf,
    typeSize,
    type BoardContent,
    type BoardLayout,
    type LayoutInput,
} from './layout-parts'

/** Light and straight: a centred headline and the whole device standing under it. */

const STYLE: TextStyle = { weight: 700, tracking: -0.035, leading: 1.04 }

/** No headline: the whole device, in the middle, with air around it. */
function alone({ index, size }: LayoutInput, shot: BoardContent): BoardLayout {
    const { height, width } = size
    const ratio = outerRatio(shot)
    const outer = Math.min(width * 0.86, (height * 0.86) / ratio)

    return {
        size,
        headline: null,
        devices: [
            deviceAt(index, shot, {
                x: (width - outer) / 2,
                y: (height - outer * ratio) / 2,
                width: outer,
            }),
        ],
    }
}

function stacked({ index, measure, size }: LayoutInput, shot: BoardContent): BoardLayout {
    const { height, width } = size
    const ratio = outerRatio(shot)
    const type = typeSize(size, 0.088)
    const zone = rowsOf(size) * type * STYLE.leading
    const pad = height * 0.05
    const top = pad + zone + height * 0.03
    // Never so wide that more than a fifth of the device falls off the board.
    const outer = Math.min(width * 0.86, ((height - top) * 1.25) / ratio)
    // A wide window on a tall board ends early. Then the pair is centred.
    const spare = Math.max(0, height - pad - (top + outer * ratio))

    return {
        size,
        headline: placeText(
            shot.headline,
            {
                x: width * 0.07,
                y: pad + spare / 2,
                width: width * 0.86,
                height: zone,
                size: type,
                style: STYLE,
                align: 'center',
                anchor: spare > 0 ? 'bottom' : 'middle',
                growth: 1.4,
            },
            measure,
        ),
        devices: [
            deviceAt(index, shot, {
                x: (width - outer) / 2,
                y: top + spare / 2,
                width: outer,
            }),
        ],
    }
}

function beside({ index, measure, size }: LayoutInput, shot: BoardContent): BoardLayout {
    const { height, width } = size
    const outer = Math.min(width * 0.28, (height * 1.3) / outerRatio(shot))

    return {
        size,
        headline: placeText(
            shot.headline,
            {
                x: width * 0.07,
                y: height * 0.1,
                width: width * 0.5,
                height: height * 0.8,
                size: typeSize(size, 0.115),
                style: STYLE,
                align: 'left',
                anchor: 'middle',
                growth: 1.4,
            },
            measure,
        ),
        devices: [
            deviceAt(index, shot, {
                x: width * 0.76 - outer / 2,
                y: height * 0.14,
                width: outer,
            }),
        ],
    }
}

export function layoutCalm(input: LayoutInput, shot: BoardContent): BoardLayout {
    if (shot.headline === '') {
        return alone(input, shot)
    }

    return isBeside(input.size, shot) ? beside(input, shot) : stacked(input, shot)
}
