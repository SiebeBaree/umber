import { mediaExtension } from '../../lib/media'
import type { PixelSize } from '../create/catalog'
import { zipStored, type ZipFile } from '../gallery/zip'
import type { Shot } from './template-set'

/**
 * Handing a set over as one archive with a readable name per picture. Resized
 * pictures are copies: the originals in the gallery are never touched.
 */

/** The largest part of the middle of a picture that has the shape of `target`. */
export function middleCrop(source: PixelSize, target: PixelSize) {
    const scale = Math.min(source.width / target.width, source.height / target.height)
    const width = target.width * scale
    const height = target.height * scale

    return { x: (source.width - width) / 2, y: (source.height - height) / 2, width, height }
}

/** The picture as a PNG, cropped and scaled to `size` when one is given. */
async function pngCopy(file: Blob, size: PixelSize | undefined): Promise<Blob> {
    // Already what was asked for, so its origin marks stay as they are.
    if (size === undefined && file.type === 'image/png') {
        return file
    }

    const bitmap = await createImageBitmap(file)

    try {
        const target = size ?? { width: bitmap.width, height: bitmap.height }
        const canvas = new OffscreenCanvas(target.width, target.height)
        const context = canvas.getContext('2d')

        if (context === null) {
            throw new Error('No canvas to draw on')
        }

        const crop = middleCrop(bitmap, target)
        context.imageSmoothingQuality = 'high'
        context.drawImage(
            bitmap,
            crop.x,
            crop.y,
            crop.width,
            crop.height,
            0,
            0,
            target.width,
            target.height,
        )

        return await canvas.convertToBlob({ type: 'image/png' })
    } finally {
        bitmap.close()
    }
}

/** The pictures of a set as PNGs, each at its own export size. */
export function pngFiles(
    pictures: readonly { readonly name: string; readonly shot: Shot }[],
): Promise<readonly ZipFile[]> {
    return Promise.all(
        pictures.flatMap(({ name, shot: { card, photo } }) =>
            photo === null
                ? []
                : [
                      pngCopy(photo.file, card.exportSize).then((blob) => ({
                          name: `${name}.png`,
                          blob,
                      })),
                  ],
        ),
    )
}

/** The pictures of a set exactly as they came, named after their shots. */
export function originalFiles(shots: readonly Shot[]): readonly ZipFile[] {
    return shots.flatMap(({ card, photo }) =>
        photo === null
            ? []
            : [
                  {
                      name: `${card.id}.${mediaExtension(photo.file.type, 'image')}`,
                      blob: photo.file,
                  },
              ],
    )
}

/** Long enough for the shell to have taken the archive off the URL. */
const REVOKE_AFTER_MS = 60_000

export async function saveZip(name: string, files: readonly ZipFile[]): Promise<void> {
    const url = URL.createObjectURL(await zipStored(files, new Date()))
    const anchor = document.createElement('a')

    anchor.href = url
    anchor.download = name
    document.body.append(anchor)
    anchor.click()
    anchor.remove()
    setTimeout(() => {
        URL.revokeObjectURL(url)
    }, REVOKE_AFTER_MS)
}
