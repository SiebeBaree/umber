import type { Shot } from './paint-device'
import type { Pixels } from './palette'

/** From a file to something the boards can draw. */

/** Small enough to read quickly, big enough to keep a button. */
const SAMPLE = 64

/** The picture at thumbnail size as plain bytes, to read its colours from. */
export function samplePixels(image: ImageBitmap): Pixels {
    const context = new OffscreenCanvas(SAMPLE, SAMPLE).getContext('2d')

    if (context === null) {
        return []
    }

    context.drawImage(image, 0, 0, SAMPLE, SAMPLE)

    return context.getImageData(0, 0, SAMPLE, SAMPLE).data
}

/** The first and last solid pixel along one line through the picture. */
function solidSpan(alpha: Uint8ClampedArray): readonly [start: number, end: number] {
    const length = alpha.length / 4
    let start = 0
    let end = length

    while (start < length && (alpha[start * 4 + 3] ?? 0) < 250) {
        start += 1
    }

    while (end > start && (alpha[(end - 1) * 4 + 3] ?? 0) < 250) {
        end -= 1
    }

    return start === end ? [0, length] : [start, end]
}

/**
 * Cuts off the see-through margin around a window. macOS puts one there for the
 * shadow, and inside a frame it would show as an empty border.
 */
async function withoutMargin(image: ImageBitmap): Promise<ImageBitmap> {
    const { height, width } = image
    const context = new OffscreenCanvas(width, height).getContext('2d', {
        willReadFrequently: true,
    })

    if (context === null) {
        return image
    }

    context.drawImage(image, 0, 0)

    // Through the middle, because the corners of a window are round.
    const [left, right] = solidSpan(context.getImageData(0, Math.floor(height / 2), width, 1).data)
    const [top, bottom] = solidSpan(context.getImageData(Math.floor(width / 2), 0, 1, height).data)

    if (right - left === width && bottom - top === height) {
        return image
    }

    const cut = await createImageBitmap(image, left, top, right - left, bottom - top)
    image.close()

    return cut
}

export async function readPicture(
    file: Blob,
): Promise<Shot & { readonly image: ImageBitmap; readonly pixels: Pixels }> {
    const image = await withoutMargin(await createImageBitmap(file))

    return { image, width: image.width, height: image.height, pixels: samplePixels(image) }
}
