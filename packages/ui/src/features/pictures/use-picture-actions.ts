import { canvasOf } from '../../lib/canvas-of'
import { mediaExtension } from '../../lib/media'
import { pictureCount } from '../../lib/picture-count'
import { saveFile } from '../../lib/save-file'
import type { Creation } from '../gallery/records'
import { useGalleryWrites } from '../gallery/use-gallery-writes'
import { useHost } from '../host/host-context'
import type { LibraryBridge } from '../library/contract'
import { NOT_IN_FOLDER, saveToLibrary } from '../library/save-to-library'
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

/** Writes them one at a time, so a large selection is never in memory at once. */
async function saveAll(library: LibraryBridge, creations: readonly Creation[]) {
    for (const creation of creations) {
        // oxlint-disable-next-line no-await-in-loop
        if (!(await saveToLibrary(library, creation))) {
            throw new Error('The folder only takes pictures and videos')
        }
    }
}

/** What a website can do instead of writing to a folder. */
function download({ id, image, kind }: Creation) {
    saveFile(image, `umber-${id.slice(0, 8)}.${mediaExtension(image.type, kind)}`)
}

interface PictureActions {
    /** Makes it a favourite, or no longer. */
    readonly like: (creation: Creation) => void
    readonly copy: (creation: Creation) => void
    /** Sees to it that the files are in the folder on disk, and offers to show them there. */
    readonly save: (creations: readonly Creation[]) => void
}

/** What can be done with a finished picture, wherever it is shown. */
export function usePictureActions(): PictureActions {
    const { library } = useHost()
    const { patch } = useGalleryWrites()
    const { notify } = useNotifications()

    const copy = async ({ image }: Creation) => {
        try {
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': asPng(image) })])
            notify({ title: 'Copied', lifetime: BRIEF_MS })
        } catch {
            notify({ title: 'Umber could not copy this picture', body: 'Try again.' })
        }
    }

    const saveTo = async (folder: LibraryBridge, creations: readonly Creation[]) => {
        const [first] = creations
        const them = creations.length === 1 ? '' : ` ${pictureCount(creations.length)}`

        try {
            await saveAll(folder, creations)
            notify({
                title: `Saved${them} to ${await folder.folder()}`,
                lifetime: PASSING_MS,
                action: { label: 'Show', run: () => void (first && folder.reveal(first.id)) },
            })
        } catch {
            notify(NOT_IN_FOLDER)
        }
    }

    return {
        like: ({ favorite, id }) => void patch([id], { favorite: favorite ? undefined : true }),
        copy: (creation) => void copy(creation),
        save: (creations) => {
            if (library === undefined) {
                for (const creation of creations) {
                    download(creation)
                }
            } else {
                void saveTo(library, creations)
            }
        },
    }
}
