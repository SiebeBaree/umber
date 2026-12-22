import { mediaExtension } from '../../lib/media'
import {
    durationOptions,
    IMAGE_MODELS,
    offerFor,
    VIDEO_MODELS,
    type ImageModel,
    type Model,
    type VideoModel,
} from '../create/catalog'
import { getCreation, type CreationRecord } from '../gallery/creations-db'
import type { GenerationApi } from '../generate/generation-context'
import type { KeysApi } from '../keys/keys-context'
import {
    AgentError,
    type GenerationRequest,
    type McpCalls,
    type McpReply,
    type McpRequest,
    type MediaFile,
    type MediaKind,
} from './contract'
import { costOf, defaultSettings, parseRequest } from './request'

function describeImageModel(model: ImageModel, paidThrough: string) {
    const settings = defaultSettings(model)
    return {
        id: model.id,
        name: model.name,
        providerId: model.provider,
        paidThrough,
        aspectRatios: model.aspectRatios,
        resolutions: model.resolutions,
        qualities: model.quality?.options ?? [],
        maxOutputs: Math.min(4, model.maxOutputs),
        references: model.references,
        defaults: {
            aspectRatio: settings.aspectRatio,
            resolution: settings.resolution,
            quality: model.quality === undefined ? null : settings.quality,
            count: 1,
        },
    }
}

function describeVideoModel(model: VideoModel, paidThrough: string) {
    const settings = defaultSettings(model)
    return {
        id: model.id,
        name: model.name,
        providerId: model.provider,
        paidThrough,
        aspectRatios: model.aspectRatios,
        resolutions: model.resolutions,
        durations: durationOptions(model.durations),
        lastFrame: model.assets.lastFrame,
        references: { max: model.assets.referenceImages, types: model.assets.types },
        defaults: {
            aspectRatio: settings.aspectRatio,
            resolution: settings.resolution,
            durationSeconds: settings.durationSeconds,
        },
    }
}

function listModels(kind: MediaKind, keys: KeysApi): McpCalls['models']['output'] {
    const models: readonly Model[] = kind === 'image' ? IMAGE_MODELS : VIDEO_MODELS
    // As the connected key sells it, so an agent is never offered a size that key lacks.
    const offers = models.flatMap((model) => offerFor(model, keys.connectedProviders) ?? [])
    const usable = new Set(offers.map(({ model }) => model.id))
    return {
        connected: offers.map(({ model, via }) =>
            model.kind === 'image'
                ? describeImageModel(model, via)
                : describeVideoModel(model, via),
        ),
        notConnected: models
            .filter(({ id }) => !usable.has(id))
            .map(({ id, name, provider }) => ({ id, name, providerId: provider })),
    }
}

async function mediaFile({ id, image, kind }: CreationRecord): Promise<MediaFile> {
    return {
        id,
        fileName: `umber-${id}.${mediaExtension(image.type, kind ?? 'image')}`,
        mediaType: image.type,
        bytes: new Uint8Array(await image.arrayBuffer()),
    }
}

async function readCreation({
    id,
    kinds,
}: McpCalls['creation']['input']): Promise<McpCalls['creation']['output']> {
    const record = await getCreation(id)
    // Rows stored before video existed carry no kind and are all images.
    if (record === undefined || !kinds.includes(record.kind ?? 'image'))
        throw new AgentError(
            'No creation with this id. It may be deleted, or its kind may be turned off for agents.',
        )
    const { image: _image, ...details } = record
    return { details, file: await mediaFile(record) }
}

/** Same generation, persistence and usage path as the composer. */
async function generate(
    request: GenerationRequest,
    keys: KeysApi,
    generation: GenerationApi,
): Promise<McpCalls['generate']['output']> {
    const input = await parseRequest(request, keys.connectedProviders)
    if (!keys.connectedProviders.has(input.via))
        throw new AgentError("Connect this model's provider in Umber Settings first.")
    const cost = costOf(input)
    const result = await generation.start(input)
    if ('error' in result) throw new AgentError(result.error)
    const { outcome, records } = result
    return {
        ...cost,
        // Fewer outputs than requested may land, and only those count as spend.
        estimatedTotalCost:
            cost.estimatedCost === null ? null : cost.estimatedCost * records.length,
        details: {
            modelId: outcome.modelId,
            modelName: outcome.modelName,
            aspectRatio: outcome.ratio,
            resolution: outcome.resolution,
            quality: outcome.quality,
            durationSeconds: outcome.durationSeconds,
            generationMs: outcome.generationMs,
            requestedCount: outcome.count,
            savedToGallery: result.persisted,
            failures: result.failures,
        },
        outputs: await Promise.all(records.map((record) => mediaFile(record))),
    }
}

async function answer(
    request: McpRequest,
    keys: KeysApi,
    generation: GenerationApi,
): Promise<McpCalls[McpRequest['action']]['output']> {
    switch (request.action) {
        case 'models':
            return listModels(request.input, keys)
        case 'creation':
            return readCreation(request.input)
        case 'estimate': {
            const input = await parseRequest(request.input, keys.connectedProviders)
            return { ...costOf(input), settings: input.settings }
        }
        case 'generate':
            return generate(request.input, keys, generation)
    }
}

/** Answers the shell's MCP tools with the app's own engine, gallery and catalog. */
export async function serveMcp(
    request: McpRequest,
    keys: KeysApi,
    generation: GenerationApi,
): Promise<McpReply> {
    try {
        return { ok: true, value: await answer(request, keys, generation) }
    } catch (error: unknown) {
        return { ok: false, message: error instanceof AgentError ? error.message : null }
    }
}
