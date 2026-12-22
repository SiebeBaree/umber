import type { TextStyle } from './fit-text'
import {
    deviceAt,
    isBeside,
    placeText,
    typeSize,
    type BoardContent,
    type BoardLayout,
    type LayoutInput,
    type PlacedText,
} from './layout-parts'

/** Dark and quiet: a corner of the screen up close, fading out above a small headline. */

const STYLE: TextStyle = { weight: 600, tracking: -0.03, leading: 1.06 }

/** Text and device as shares of the board, for a wide board and for a tall one. */
const BESIDE = {
    text: { x: 0.07, y: 0.1, width: 0.42, height: 0.8, type: 0.1 },
    device: { x: 0.53, y: 0.14, width: 0.56 },
} as const

const STACKED = {
    text: { x: 0.09, y: 0.7, width: 0.82, height: 0.245, type: 0.092 },
    device: { x: 0.09, y: 0.075, width: 1.24 },
} as const

function headline(
    { measure, size }: LayoutInput,
    text: string,
    box: (typeof BESIDE | typeof STACKED)['text'],
): PlacedText {
    return placeText(
        text,
        {
            x: size.width * box.x,
            y: size.height * box.y,
            width: size.width * box.width,
            height: size.height * box.height,
            size: typeSize(size, box.type),
            style: STYLE,
            align: 'left',
            anchor: 'bottom',
            growth: 1,
        },
        measure,
    )
}

export function layoutClose(input: LayoutInput, shot: BoardContent): BoardLayout {
    const { index, size } = input
    const wide = isBeside(size, shot)
    const { device: place, text } = wide ? BESIDE : STACKED
    const device = deviceAt(index, shot, {
        x: size.width * place.x,
        y: size.height * place.y,
        width: size.width * place.width,
    })

    if (shot.headline === '') {
        // A wide window ends early on a tall board, so it hangs in the middle.
        const spare = Math.max(0, size.height - device.y - device.height)

        return {
            size,
            headline: null,
            devices: [spare === 0 ? device : { ...device, y: (size.height - device.height) / 2 }],
        }
    }

    const placed = headline(input, shot.headline, text)
    const to = placed.y - size.height * 0.01

    return {
        size,
        headline: placed,
        devices: [wide ? device : { ...device, fade: { from: to - size.height * 0.3, to } }],
    }
}
