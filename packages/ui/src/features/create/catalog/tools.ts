import type { ImageModel } from './types'

/**
 * What Recraft does to a finished picture. Each one is shaped like a model, so a
 * run of it costs, lands in the gallery and is remembered like any other. They
 * are kept out of `IMAGE_MODELS` because nobody picks one to draw with.
 */
const TOOL = {
    provider: 'recraft',
    kind: 'image',
    // Only here to complete the type. The picture brings its own shape and size.
    aspectRatios: ['1:1'],
    resolutions: ['1K'],
    maxOutputs: 1,
    references: { max: 1, types: ['image/jpeg', 'image/png', 'image/webp'] },
} as const

/** Makes a picture larger and sharper and leaves its content alone. */
export const UPSCALE: ImageModel = {
    ...TOOL,
    id: 'recraft-crisp-upscale',
    name: 'Recraft Crisp Upscale',
    releasedOn: '2025-01-30',
    pricePerImage: 0.004,
}

export const REMOVE_BACKGROUND: ImageModel = {
    ...TOOL,
    id: 'recraft-remove-background',
    name: 'Recraft Remove Background',
    releasedOn: '2025-01-30',
    pricePerImage: 0.01,
}
