import { assetCapabilitiesOf, type Model } from './catalog'

/**
 * A picture as this model can read it: itself, or a PNG of it when the model
 * does not take its format. Nobody chose the format of a picture they made in
 * Umber, so nobody hears about it either.
 */
export async function readableBy(model: Model, file: File): Promise<File> {
    if (assetCapabilitiesOf(model).types.includes(file.type)) {
        return file
    }

    const bitmap = await createImageBitmap(file).catch(() => {
        throw new Error('Could not read one of the images. Try a PNG, JPEG or WebP file.')
    })

    try {
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
        canvas.getContext('2d')?.drawImage(bitmap, 0, 0)
        const png = await canvas.convertToBlob({ type: 'image/png' })

        return new File([png], `${file.name}.png`, { type: png.type })
    } finally {
        bitmap.close()
    }
}
