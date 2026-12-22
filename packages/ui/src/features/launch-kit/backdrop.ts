import type { Size } from './devices'

/** Which part of a picture a board shows, in the picture's own pixels. */
export interface Crop extends Size {
    readonly x: number
    readonly y: number
}

/**
 * One picture behind a whole row of upright boards, so the scene runs on from
 * board to board. A wide board stands alone and shows all of it.
 */
export function cropFor(
    picture: Size,
    { count, index, size }: { readonly count: number; readonly index: number; readonly size: Size },
): Crop {
    const [boards, place] = size.width > size.height ? [1, 0] : [count, index]
    const ratio = (size.width * boards) / size.height
    const width = Math.min(picture.width, picture.height * ratio)
    const height = Math.min(picture.height, picture.width / ratio)

    return {
        x: (picture.width - width) / 2 + (place * width) / boards,
        y: (picture.height - height) / 2,
        width: width / boards,
        height,
    }
}
