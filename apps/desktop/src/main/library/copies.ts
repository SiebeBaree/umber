import { randomUUID } from 'node:crypto'
import { rename, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, extname, join } from 'node:path'

import type { LibraryFile } from '@umber/ui/library'
import { BrowserWindow, dialog, shell } from 'electron'

import { fileStem } from './file-name'
import { claimName } from './library'
import { mediaFile } from './media-file'

/**
 * Copies that someone puts wherever they like. Umber writes them and does not
 * keep track of them, unlike the ones in its own folder.
 */

interface Place {
    readonly folder: string
    /** What to point at in Finder or Explorer. */
    readonly shown: string
}

/** The app gets an id for a place and never the path. They last until Umber quits. */
const places = new Map<string, Place>()

function remember(place: Place): string {
    const id = randomUUID()
    places.set(id, place)
    return id
}

function placeOf(id: string): Place {
    const place = places.get(id)
    if (place === undefined) throw new Error('Nobody picked this place')
    return place
}

type Media = NonNullable<ReturnType<typeof mediaFile>>

function readyToWrite({ bytes, details }: LibraryFile) {
    const media = mediaFile(bytes)
    if (media === null) throw new Error('This is not a picture or a video')
    return { media, stem: fileStem(details.prompt, details.createdAt) }
}

/**
 * Gives the file its name once all of it is on the disk, so a full disk never
 * leaves half a picture, or costs someone the file they were replacing.
 */
async function writeWhole(path: string, file: Uint8Array): Promise<void> {
    const unfinished = join(dirname(path), `.${randomUUID()}.tmp`)
    try {
        await writeFile(unfinished, file, { flush: true })
        await rename(unfinished, path)
    } catch (error: unknown) {
        await rm(unfinished, { force: true })
        throw error
    }
}

/** Writes it under the first name that is still free. Resolves with the path. */
async function writeBeside(
    folder: string,
    stem: string,
    { extension, file }: Media,
): Promise<string> {
    const path = await claimName(folder, stem, extension)
    try {
        await writeWhole(path, file)
        return path
    } catch (error: unknown) {
        await rm(path, { force: true })
        throw error
    }
}

/** What the name of such a file can end in. */
function endingsOf(extension: string): string[] {
    return extension === 'jpg' ? ['jpg', 'jpeg'] : [extension]
}

/**
 * Writes it under the name someone gave it. The dialog on Linux leaves out the
 * extension when they do. Then it asked about another file than the one this
 * becomes, so whatever has that name stays as it is.
 */
async function writeNamed(path: string, media: Media): Promise<string> {
    if (!endingsOf(media.extension).includes(extname(path).slice(1).toLowerCase())) {
        return writeBeside(dirname(path), basename(path), media)
    }
    await writeWhole(path, media.file)
    return path
}

/** What a dialog hangs on, so nothing else can be pressed while it is open. */
function umberWindow(): BrowserWindow {
    const [window] = BrowserWindow.getAllWindows()
    if (window === undefined) throw new Error('There is no window to ask in')
    return window
}

/** Asks for a name and a folder and writes the copy. Null when someone changed their mind. */
export async function saveAs(source: LibraryFile): Promise<string | null> {
    const { media, stem } = readyToWrite(source)
    const { extension } = media
    const { canceled, filePath } = await dialog.showSaveDialog(umberWindow(), {
        // Only a name, so the system opens the folder that was used last.
        defaultPath: `${stem}.${extension}`,
        filters: [{ name: extension.toUpperCase(), extensions: endingsOf(extension) }],
    })
    if (canceled) return null
    const shown = await writeNamed(filePath, media)
    return remember({ folder: dirname(shown), shown })
}

/** Asks for a folder to put several copies in. Null when someone changed their mind. */
export async function choosePlace(): Promise<string | null> {
    const { filePaths } = await dialog.showOpenDialog(umberWindow(), {
        buttonLabel: 'Save here',
        properties: ['openDirectory', 'createDirectory'],
    })
    const [folder] = filePaths
    return folder === undefined ? null : remember({ folder, shown: folder })
}

/** Writes a copy there under a name that is still free. */
export async function saveCopy(id: string, source: LibraryFile): Promise<void> {
    const { folder } = placeOf(id)
    const { media, stem } = readyToWrite(source)
    places.set(id, { folder, shown: await writeBeside(folder, stem, media) })
}

export function showCopy(id: string): void {
    shell.showItemInFolder(placeOf(id).shown)
}
