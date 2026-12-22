import type { CreationRecord } from '../gallery/records'
import type { LibraryBridge } from './contract'

/** Writes one creation to the folder, exactly as its maker sent it. */
export async function saveToLibrary(
    library: LibraryBridge,
    { id, image, via, ...record }: CreationRecord,
): Promise<void> {
    await library.save({
        id,
        bytes: new Uint8Array(await image.arrayBuffer()),
        mediaType: image.type,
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
