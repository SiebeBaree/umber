import type { AspectRatio } from '../create/catalog'

/** One finished creation as it is stored, file included. */
export interface CreationRecord {
    readonly id: string
    readonly parentId?: string | undefined
    readonly rootId?: string | undefined
    readonly version?: number | undefined
    /** Shared by the results of one comparison. */
    readonly compareId?: string | undefined
    /** Estimate captured at generation time, in USD. Null means unknown. */
    readonly estimatedCost?: number | null | undefined
    /** What the provider said it charged for this file, in USD. Few of them say. */
    readonly cost?: number | undefined
    /** Absent on rows stored before video existed, which are all images. */
    readonly kind?: 'image' | 'video'
    readonly prompt: string
    /** Who made the model. */
    readonly providerId: string
    /** Whose key paid. Absent on rows from before a model could have a second seller. */
    readonly via?: string | undefined
    readonly modelId: string
    readonly modelName: string
    readonly ratio: AspectRatio
    /**
     * The settings the run was made with. Optional because rows written before
     * the details were shown carry neither, and a stored creation is never
     * rewritten — the details leave out what a row cannot answer.
     */
    readonly resolution?: string | undefined
    readonly quality?: string | undefined
    /** Clip length in seconds; only video rows carry one. */
    readonly durationSeconds?: number | undefined
    /**
     * How long the run took, in milliseconds, from pressing send to the file
     * arriving. Absent on rows stored before it was recorded and on a clip that
     * Umber was closed for.
     */
    readonly generationMs?: number | undefined
    /** Epoch milliseconds; the gallery sorts newest first on this. */
    readonly createdAt: number
    /** The file itself. Named for the store's image-only beginnings; video
     * rows keep their clip here too. */
    readonly image: Blob
    readonly favorite?: boolean | undefined
    /** The name of the folder it was filed under. A folder is nothing more than its name. */
    readonly folder?: string | undefined
    /** When it was deleted, in epoch milliseconds. It can be put back until the trash is emptied. */
    readonly deletedAt?: number | undefined
}

/**
 * A creation as the screens show it: the record, with its file as an object URL
 * and the gaps of older rows filled in. Whoever made the URL also revokes it.
 */
export interface Creation extends Omit<CreationRecord, 'image' | 'kind' | 'via'> {
    readonly kind: 'image' | 'video'
    readonly via: string
    readonly url: string
    /** The blob's own media type, so a download can be named correctly. */
    readonly mediaType: string
}

/**
 * Mints an object URL over the file, which the caller owns from there, unless it
 * already holds one.
 */
export function toCreation(
    { image, kind = 'image', via, ...record }: CreationRecord,
    url = URL.createObjectURL(image),
): Creation {
    return {
        ...record,
        kind,
        // Before a model could have a second seller, its maker was the only one.
        via: via ?? record.providerId,
        url,
        mediaType: image.type,
    }
}

/** The parts of a creation its owner may change after the fact. */
export type CreationPatch = Pick<CreationRecord, 'deletedAt' | 'favorite' | 'folder'>

/**
 * What a run cost and how long it took, kept apart from the file so spending
 * stays true after a creation is deleted. A run that made nothing is here too.
 */
export type UsageRecord = Pick<
    CreationRecord,
    | 'id'
    | 'modelId'
    | 'modelName'
    | 'createdAt'
    | 'generationMs'
    | 'estimatedCost'
    | 'cost'
    | 'via'
    | 'rootId'
    | 'version'
> & {
    /** Set on a run that made nothing. */
    readonly failure?: {
        readonly reason: string
        /** `maybe` when the provider took the job or never answered: Umber cannot see their bill. */
        readonly charged: 'no' | 'maybe'
    }
}

export function usageOf(record: CreationRecord): UsageRecord {
    const { id, modelId, modelName, createdAt, generationMs, estimatedCost, cost, via } = record

    return {
        id,
        modelId,
        modelName,
        createdAt,
        generationMs,
        estimatedCost,
        cost,
        via,
        rootId: record.rootId ?? id,
        version: record.version ?? 1,
    }
}
