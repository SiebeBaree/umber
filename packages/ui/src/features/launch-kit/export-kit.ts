import { zipStored, type ZipFile } from '../gallery/zip'
import { everySheet, type Sheet } from './formats'
import type { Kit } from './kit'
import { layoutSheet, paintSheet } from './render'

/** A PNG at the exact size. An opaque canvas writes no alpha channel, which the stores refuse. */
async function pictureOf(kit: Kit, sheet: Sheet): Promise<Blob> {
    const canvas = new OffscreenCanvas(sheet.size.width, sheet.size.height)
    const context = canvas.getContext('2d', { alpha: false })

    if (context === null) {
        throw new Error('This computer could not draw the pictures.')
    }

    paintSheet(context, kit, sheet, { layout: layoutSheet(kit, sheet), scale: 1 })

    return await canvas.convertToBlob({ type: 'image/png' })
}

/**
 * How many pictures are drawn together. The browser can hold a PNG back for a second when it is
 * busy, and together they wait only once. All of them at once would be too much memory: a full
 * kit is some fifty pictures of up to 23 MB each before they are packed.
 */
const TOGETHER = 8

/** Every picture of the kit in one zip, with a folder per store. */
export async function exportKit(kit: Kit): Promise<Blob> {
    const sheets = everySheet(kit.boards)
    const files: ZipFile[] = []

    await sheets.reduce(async (before, _, start) => {
        await before

        if (start % TOGETHER === 0) {
            const batch = sheets.slice(start, start + TOGETHER).map(async (sheet) => ({
                name: `${sheet.path}.png`,
                blob: await pictureOf(kit, sheet),
            }))

            files.push(...(await Promise.all(batch)))
        }
    }, Promise.resolve())

    return await zipStored(files, new Date())
}

/** `Tideline` becomes `tideline-launch-kit.zip`. */
export function archiveName(name: string): string {
    const slug = name
        .toLowerCase()
        .replaceAll(/[^\p{L}\p{N}]+/gu, '-')
        .replaceAll(/^-|-$/gu, '')

    return `${slug === '' ? 'app' : slug}-launch-kit.zip`
}
