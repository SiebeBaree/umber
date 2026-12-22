import type { PlacedText } from './layout-parts'

/** A hair wider than measured, so a rounded pixel never breaks a line early. */
const SLACK = 2

/** Where the headline is on the page, for whatever lies on top of it. */
export function headlineBox({ align, height, width, x, y }: PlacedText, scale: number) {
    return {
        left: x * scale - (align === 'left' ? 0 : SLACK / 2),
        top: y * scale,
        width: width * scale + SLACK,
        height: height * scale,
    }
}
