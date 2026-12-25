import { getCreation } from '../gallery/creations-db'
import type { CreationRecord } from '../gallery/records'
import type { Notice } from '../notifications/notifications-context'
import type { LibraryBridge, LibraryFile } from './contract'

/** What to say when a file does not get to the folder. */
export const NOT_IN_FOLDER: Notice = {
    title: 'Umber could not save to your folder',
    body: 'Check the folder in Settings.',
}

/** What to say when a file does not leave it. */
export const STILL_IN_FOLDER: Notice = {
    title: 'Copies are still in your folder',
    body: 'They would not go to the trash. Delete them there.',
}

/**
 * A creation as the shell takes it. The file is as its maker sent it, and the
 * shell only adds the standard AI label to a picture without any mark of origin.
 */
export async function libraryFile({
    id,
    image,
    via,
    ...record
}: CreationRecord): Promise<LibraryFile> {
    return {
        id,
        bytes: new Uint8Array(await image.arrayBuffer()),
        details: {
            prompt: record.prompt,
            modelId: record.modelId,
            modelName: record.modelName,
            via: via ?? record.providerId,
            ratio: record.ratio,
            resolution: record.resolution,
            quality: record.quality,
            durationSeconds: record.durationSeconds,
            cost: record.cost ?? record.estimatedCost ?? undefined,
            createdAt: record.createdAt,
        },
    }
}

async function copyOne(library: LibraryBridge, id: string) {
    const record = await getCreation(id)

    if (record !== undefined) {
        await library.save(await libraryFile(record))

        // Deleted on its way there, when the folder did not have the file yet to let go of.
        if ((await getCreation(id)) === undefined) {
            await library.trash([id])
        }
    }
}

/** Copies what is in the gallery to the folder, one at a time, so the files are never in memory together. */
export async function copyToLibrary(library: LibraryBridge, ids: readonly string[]): Promise<void> {
    for (const id of ids) {
        // oxlint-disable-next-line no-await-in-loop
        await copyOne(library, id)
    }
}
