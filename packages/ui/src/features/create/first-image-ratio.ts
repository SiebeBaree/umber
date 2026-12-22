import { ratioParts, type AspectRatio, type ImageModel } from './catalog'

/** The ratio as this model takes it, or undefined when it cannot render that exact shape. */
export function exactRatio(
    width: number,
    height: number,
    model: ImageModel,
): AspectRatio | undefined {
    const fixed = model.aspectRatios.find((option) => {
        const parts = ratioParts(option)
        return width * parts.height === height * parts.width
    })
    if (fixed !== undefined) return fixed
    const { freeShape = false } = model
    const stretch = Math.max(width, height) / Math.min(width, height)
    return freeShape !== false && stretch <= freeShape ? `${width}:${height}` : undefined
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
