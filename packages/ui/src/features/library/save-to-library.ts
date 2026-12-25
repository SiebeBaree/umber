import type { CreationRecord } from '../gallery/records'
import type { LibraryBridge } from './contract'

/**
 * Writes one creation to the folder as its maker sent it. The shell only adds
 * the standard AI label to a picture that arrived without any mark of origin.
 */
export async function saveToLibrary(
    library: LibraryBridge,
    { id, image, via, ...record }: CreationRecord,
): Promise<void> {
    await library.save({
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
    })
}
