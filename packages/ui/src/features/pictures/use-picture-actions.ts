import { canvasOf } from '../../lib/canvas-of'
import { mediaExtension } from '../../lib/media'
import { pictureCount } from '../../lib/picture-count'
import { saveFile } from '../../lib/save-file'
import type { Creation } from '../gallery/records'
import { useGalleryWrites } from '../gallery/use-gallery-writes'
import { useHost } from '../host/host-context'
import type { LibraryBridge } from '../library/contract'
import { libraryFile } from '../library/save-to-library'
import { BRIEF_MS, PASSING_MS, useNotifications } from '../notifications/notifications-context'

/** The clipboard only takes PNG. */
async function asPng(image: Blob): Promise<Blob> {
    if (image.type === 'image/png') {
        return image
    }

    const picture = await createImageBitmap(image)
    const canvas = canvasOf(picture, picture)
    picture.close()

    return canvas.convertToBlob({ type: 'image/png' })
}

/**
 * Asks where they go and writes them there, one at a time, so a large selection
 * is never in memory at once. Null when someone changed their mind.
 */
async function saveCopies(library: LibraryBridge, creations: readonly Creation[]) {
    const [only, ...others] = creations

    if (only !== undefined && others.length === 0) {
        return library.saveAs(await libraryFile(only))
    }

    const place = await library.choosePlace()

    if (place !== null) {
        for (const creation of creations) {
            // oxlint-disable-next-line no-await-in-loop
            await library.saveCopy(place, await libraryFile(creation))
        }
    }

    return place
}

/** What a website can do instead of writing to a folder. */
function download({ id, image, kind }: Creation) {
    saveFile(image, `umber-${id.slice(0, 8)}.${mediaExtension(image.type, kind)}`)
}

interface PictureActions {
    /** Makes it a favourite, or no longer. */
    readonly like: (creation: Creation) => void
    readonly copy: (creation: Creation) => void
    /** Puts copies wherever someone likes. Says whether that happened. */
    readonly save: (creations: readonly Creation[]) => Promise<boolean>
}

/** Saving in the app, which tells where the copies went. */
function useSaveCopies() {
    const { notify } = useNotifications()

    return async (library: LibraryBridge, creations: readonly Creation[]) => {
        const { length } = creations
        const title = length === 1 ? 'Saved' : `Saved ${pictureCount(length)}`

        try {
            const place = await saveCopies(library, creations)

            if (place !== null) {
                notify({
                    title,
                    lifetime: PASSING_MS,
                    action: { label: 'Show', run: () => void library.showCopy(place) },
                })
            }

            return place !== null
        } catch {
            notify({ title: 'Umber could not save there', body: 'Pick another place.' })

            return false
        }
    }
}

/** What can be done with a finished picture, wherever it is shown. */
export function usePictureActions(): PictureActions {
    const { library } = useHost()
    const { patch } = useGalleryWrites()
    const { notify } = useNotifications()
    const saveInApp = useSaveCopies()

    const copy = async ({ image }: Creation) => {
        try {
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': asPng(image) })])
            notify({ title: 'Copied', lifetime: BRIEF_MS })
        } catch {
            notify({ title: 'Umber could not copy this picture', body: 'Try again.' })
        }
    }

    return {
        like: ({ favorite, id }) => void patch([id], { favorite: favorite ? undefined : true }),
        copy: (creation) => void copy(creation),
        save: (creations) => {
            if (library !== undefined) {
                return saveInApp(library, creations)
            }

            for (const creation of creations) {
                download(creation)
            }

            return Promise.resolve(true)
        },
    }
}
