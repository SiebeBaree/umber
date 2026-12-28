import { canvasOf } from '../../lib/canvas-of'
import { mediaExtension } from '../../lib/media'
import { countOf } from '../../lib/picture-count'
import { saveFile } from '../../lib/save-file'
import { track } from '../analytics/track'
import { aboutPictures } from '../gallery/about-pictures'
import type { Creation } from '../gallery/records'
import { useGalleryWrites } from '../gallery/use-gallery-writes'
import { useHost } from '../host/host-context'
import type { LibraryBridge } from '../library/contract'
import { libraryFile } from '../library/save-to-library'
import {
    BRIEF_MS,
    PASSING_MS,
    useNotifications,
    type Notice,
} from '../notifications/notifications-context'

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
 * Writes them there one at a time, so a large selection is never in memory at
 * once. Resolves with the ones that would not go.
 */
async function saveEach(library: LibraryBridge, place: string, creations: readonly Creation[]) {
    const left: Creation[] = []

    for (const creation of creations) {
        try {
            // oxlint-disable-next-line no-await-in-loop
            await library.saveCopy(place, await libraryFile(creation))
        } catch {
            left.push(creation)
        }
    }

    if (left.length === creations.length) {
        throw new Error('None of them could be saved')
    }

    return left
}

/** Asks where they go and puts them there. The place is null when someone changed their mind. */
async function saveCopies(library: LibraryBridge, creations: readonly Creation[]) {
    const [only, ...others] = creations

    if (only !== undefined && others.length === 0) {
        return { place: await library.saveAs(await libraryFile(only)), left: [] }
    }

    const place = await library.choosePlace()

    return { place, left: place === null ? [] : await saveEach(library, place, creations) }
}

/** Says what was saved. When some would not go, it stays until someone has read it. */
function savedNotice(wanted: readonly Creation[], left: readonly Creation[]): Notice {
    if (left.length > 0) {
        return {
            title: `Saved ${wanted.length - left.length} of ${countOf(wanted)}`,
            body: 'Umber could not save the rest. Try again.',
        }
    }

    return {
        title: wanted.length === 1 ? 'Saved' : `Saved ${countOf(wanted)}`,
        lifetime: PASSING_MS,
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
    /** Puts copies wherever someone likes. Resolves with the ones that are not there. */
    readonly save: (creations: readonly Creation[]) => Promise<readonly Creation[]>
}

/** Saving in the app, which tells where the copies went. */
function useSaveCopies() {
    const { notify } = useNotifications()

    return async (library: LibraryBridge, creations: readonly Creation[]) => {
        try {
            const { left, place } = await saveCopies(library, creations)

            if (place === null) {
                return creations
            }

            notify({
                ...savedNotice(creations, left),
                action: { label: 'Show', run: () => void library.showCopy(place) },
            })

            track({
                event: 'picture_saved',
                ...aboutPictures(creations.filter((creation) => !left.includes(creation))),
            })

            return left
        } catch {
            notify({ title: 'Umber could not save there', body: 'Pick another place.' })

            return creations
        }
    }
}

/** What can be done with a finished picture, wherever it is shown. */
export function usePictureActions(): PictureActions {
    const { library } = useHost()
    const { patch } = useGalleryWrites()
    const { notify } = useNotifications()
    const saveInApp = useSaveCopies()

    const copy = async (creation: Creation) => {
        const { image } = creation

        try {
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': asPng(image) })])
            notify({ title: 'Copied', lifetime: BRIEF_MS })
            track({ event: 'picture_copied', ...aboutPictures([creation]) })
        } catch {
            notify({ title: 'Umber could not copy this picture', body: 'Try again.' })
        }
    }

    return {
        like: (creation) => {
            const { favorite, id } = creation
            void patch([id], { favorite: favorite ? undefined : true })

            if (!favorite) {
                track({ event: 'picture_favourited', ...aboutPictures([creation]) })
            }
        },
        copy: (creation) => void copy(creation),
        save: (creations) => {
            if (library !== undefined) {
                return saveInApp(library, creations)
            }

            for (const creation of creations) {
                download(creation)
            }

            return Promise.resolve([])
        },
    }
}
