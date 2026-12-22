import { rmSync } from 'node:fs'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { basename, isAbsolute, join } from 'node:path'

import { AgentError, type MediaFile, type MediaKind, type ReferenceImage } from '@umber/ui/mcp'

import { resolveSaveTo, writeNew } from './save-to'

const MEBIBYTE = 1024 * 1024
const MAX_REFERENCE = 10 * MEBIBYTE
/** All images of one request together, since they cross to the renderer in one message. */
const MAX_REQUEST = 100 * MEBIBYTE

/** Goes by the file's own bytes, so an agent cannot send a provider anything but an image. */
function imageType(bytes: Buffer): ReferenceImage['mediaType'] | null {
    if (bytes.subarray(0, 8).toString('latin1') === '\u0089PNG\r\n\u001A\n') return 'image/png'
    if (bytes.subarray(0, 3).toString('latin1') === '\u00FF\u00D8\u00FF') return 'image/jpeg'
    if (
        bytes.subarray(0, 4).toString('latin1') === 'RIFF' &&
        bytes.subarray(8, 12).toString('latin1') === 'WEBP'
    )
        return 'image/webp'
    return null
}

async function readImage(path: string): Promise<ReferenceImage> {
    if (!isAbsolute(path)) throw new AgentError(`Use an absolute path instead of ${path}.`)
    const unreadable = () => {
        throw new AgentError(
            `Umber could not open ${path}. Check that it exists and that Umber may read that folder.`,
        )
    }
    const stats = await stat(path).catch(unreadable)
    if (!stats.isFile()) throw new AgentError(`${path} is not a file.`)
    if (stats.size > MAX_REFERENCE) throw new AgentError(`${path} is larger than 10 MiB.`)
    const bytes = await readFile(path).catch(unreadable)
    const mediaType = imageType(bytes)
    if (mediaType === null) throw new AgentError(`${path} is not a PNG, JPEG or WebP image.`)
    return { name: basename(path), mediaType, bytes: new Uint8Array(bytes) }
}

/** Reads the images an agent named, one at a time so the total is checked before the next. */
export async function readImages(paths: readonly string[]): Promise<readonly ReferenceImage[]> {
    const images: ReferenceImage[] = []
    let total = 0
    for (const path of paths) {
        // oxlint-disable-next-line eslint/no-await-in-loop
        const image = await readImage(path)
        total += image.bytes.length
        if (total > MAX_REQUEST)
            throw new AgentError('The images in one request must be at most 100 MiB together.')
        images.push(image)
    }
    return images
}

const UNSAVED =
    'Umber could not write this file. Ask the user to free up disk space and to save it from the Create page in Umber before quitting.'

/** Where a result was wanted, and what it is for. */
export interface Destination {
    readonly saveTo: string
    readonly kind: MediaKind
}

/**
 * Copies of creations that agents can open. The gallery keeps the originals in
 * the renderer's own storage, which has no paths. `folder` is Umber's own, so
 * whatever a crash leaves in it is cleared on the next launch.
 */
export class CreationFiles {
    constructor(private readonly folder: string) {}

    /** `path` is null when the disk refused the copy, so a paid result still gets reported. */
    async save({ bytes, fileName, id, mediaType }: MediaFile) {
        const described = { id, mediaType, sizeBytes: bytes.length }
        const path = join(this.folder, basename(fileName))
        try {
            await mkdir(this.folder, { recursive: true, mode: 0o700 })
            await writeFile(path, bytes)
            return { ...described, path }
        } catch {
            return { ...described, path: null, note: UNSAVED }
        }
    }

    /**
     * Writes a result where the agent asked, or in Umber's own folder when that
     * stopped working while it was being made. It is paid for by then.
     */
    async deliver(file: MediaFile, { kind, saveTo }: Destination) {
        try {
            const path = await writeNew(await resolveSaveTo(saveTo, kind), file)
            return { id: file.id, mediaType: file.mediaType, sizeBytes: file.bytes.length, path }
        } catch (error: unknown) {
            console.warn('Could not save a result where an agent asked for it', error)
            const kept = await this.save(file)
            return kept.path === null
                ? kept
                : {
                      ...kept,
                      note: 'Umber could not write to saveTo. This copy is deleted when Umber quits, so move it.',
                  }
        }
    }

    /** Windows refuses to delete a file that is open elsewhere. The next launch gets it. */
    clear(): void {
        try {
            rmSync(this.folder, { recursive: true, force: true })
        } catch (error: unknown) {
            console.warn('Could not delete the files made for agents', error)
        }
    }
}
