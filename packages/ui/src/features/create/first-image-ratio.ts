import { ratioParts, type AspectRatio, type ImageModel } from './catalog'

/** The ratio as this model takes it, or undefined when it cannot render that exact shape. */
export function exactRatio(
    width: number,
    height: number,
    model: ImageModel,
): AspectRatio | undefined {
    const ratio = width / height
    const fixed = model.aspectRatios.find((option) => {
        const parts = ratioParts(option)
        return width * parts.height === height * parts.width
    })
    if (fixed !== undefined) return fixed
    const ideogramV2 = model.id === 'ideogram-v4-5' || model.id === 'ideogram-v4-6'
    if (ideogramV2 && ratio >= 1 / 6 && ratio <= 6) return `${width}:${height}`
    const flexible = model.id.startsWith('gpt-image-2') || model.id.startsWith('flux-2-')
    return flexible && ratio >= 1 / 3 && ratio <= 3 ? `${width}:${height}` : undefined
}

/** Fixed-shape APIs must never silently substitute a crop for the uploaded shape. */
export function matchImageRatio(width: number, height: number, model: ImageModel): AspectRatio {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
        throw new Error('Could not read the first image dimensions.')
    }
    const exact = exactRatio(width, height, model)
    if (exact !== undefined) return exact
    throw new Error(
        `Umber cannot preserve this image's ${width}:${height} shape with ${model.name}. Choose one of its listed aspect ratios.`,
    )
}

/** The picture's own size, as a ratio nobody has rounded yet. */
export async function imageRatio(file: File | undefined): Promise<AspectRatio> {
    if (file === undefined) throw new Error('Upload a reference image to use First image.')
    const bitmap = await createImageBitmap(file).catch(() => {
        throw new Error('Could not read the first image. Try a PNG, JPEG or WebP file.')
    })
    try {
        return `${bitmap.width}:${bitmap.height}`
    } finally {
        bitmap.close()
    }
}

export async function firstImageRatio(
    file: File | undefined,
    model: ImageModel,
): Promise<AspectRatio> {
    const { height, width } = ratioParts(await imageRatio(file))

    return matchImageRatio(width, height, model)
}
