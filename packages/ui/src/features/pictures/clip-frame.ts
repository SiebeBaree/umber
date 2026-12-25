import { canvasOf } from '../../lib/canvas-of'
import { urlOf } from '../../lib/url-of'

/** Waits until a clip has a frame to show. Rejects for a file that is no clip. */
async function frameReady(clip: HTMLVideoElement): Promise<void> {
    if (clip.readyState >= clip.HAVE_CURRENT_DATA) {
        return
    }

    // One that broke before does not say so again.
    if (clip.error === null) {
        await new Promise((resolve) => {
            clip.addEventListener('loadeddata', resolve, { once: true })
            clip.addEventListener('error', resolve, { once: true })
        })
    }

    if (clip.error !== null) {
        throw new Error('Umber could not read this video.')
    }
}

/** A clip that is on no page, at its first frame, for whoever only needs that. */
export async function clipAt(file: Blob): Promise<HTMLVideoElement> {
    const clip = document.createElement('video')
    clip.muted = true
    clip.preload = 'auto'
    clip.src = urlOf(file)
    await frameReady(clip)

    return clip
}

/** The frame a clip stands at, as a picture. A JPEG, because a PNG of a 4K frame is more than some sellers take. */
export async function frameOf(clip: HTMLVideoElement): Promise<File> {
    clip.pause()
    await frameReady(clip)
    const frame = await canvasOf(clip, {
        width: clip.videoWidth,
        height: clip.videoHeight,
    }).convertToBlob({ type: 'image/jpeg', quality: 0.95 })

    return new File([frame], 'frame.jpg', { type: frame.type })
}
