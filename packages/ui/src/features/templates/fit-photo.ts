/** What `fitPhoto` can read in every shell; HEIC needs converting first. */
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

/**
 * Longest edge a reference photo keeps. Plenty for a face or a label, and five
 * of them stay well under a request's size limit where phone originals would not.
 */
const MAX_EDGE = 1536

/** Shrinks a picked file to `MAX_EDGE` as a JPEG, upright as the camera meant it. */
export async function fitPhoto(file: File): Promise<Blob> {
    const unreadable = new Error(`Umber couldn’t read ${file.name}. Try a JPEG or PNG.`)
    const bitmap = await createImageBitmap(file).catch(() => {
        throw unreadable
    })

    try {
        const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(bitmap.width * scale)
        canvas.height = Math.round(bitmap.height * scale)
        const context = canvas.getContext('2d')

        if (context === null) {
            throw unreadable
        }

        // JPEG has no alpha, so transparent areas would otherwise turn black.
        context.fillStyle = '#fff'
        context.fillRect(0, 0, canvas.width, canvas.height)
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

        return await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(
                (blob) => {
                    if (blob === null) {
                        reject(unreadable)
                    } else {
                        resolve(blob)
                    }
                },
                'image/jpeg',
                0.9,
            )
        })
    } finally {
        bitmap.close()
    }
}
