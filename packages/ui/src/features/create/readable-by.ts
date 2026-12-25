import { canvasOf } from '../../lib/canvas-of'
import { assetCapabilitiesOf, type Model } from './catalog'

/** What Umber can open. What a model does not take of these goes to it as a copy in a format that it does. */
export const PICTURE_TYPES: readonly string[] = [
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/gif',
    'image/avif',
    'image/bmp',
]

/** High enough that nobody sees a difference. */
const JPEG_QUALITY = 0.95

/** Whether any of it is see-through. The last byte of every four is how solid a pixel is. */
function isSeeThrough(canvas: OffscreenCanvas): boolean {
    const { height, width } = canvas
    const data = canvas.getContext('2d')?.getImageData(0, 0, width, height).data ?? []

    for (let alpha = 3; alpha < data.length; alpha += 4) {
        if (data[alpha] !== 255) {
            return true
        }
    }

    return false
}

/**
 * A picture as this model can read it: itself, or a copy in another format when
 * the model does not take its own. That is a JPEG, because a PNG of a photo can
 * outgrow what a seller takes, or a PNG for a picture that is partly see-through.
 */
export async function readableBy(model: Model, file: File): Promise<File> {
    const { types } = assetCapabilitiesOf(model)

    if (types.includes(file.type)) {
        return file
    }

    const bitmap = await createImageBitmap(file).catch(() => {
        throw new Error('Umber could not read one of the pictures. Try a PNG, JPEG or WebP file.')
    })

    const canvas = canvasOf(bitmap, bitmap)
    bitmap.close()
    const asJpeg = types.includes('image/jpeg') && !isSeeThrough(canvas)
    const copy = await canvas.convertToBlob(
        asJpeg ? { type: 'image/jpeg', quality: JPEG_QUALITY } : { type: 'image/png' },
    )

    return new File([copy], `${file.name}.${asJpeg ? 'jpg' : 'png'}`, { type: copy.type })
}
