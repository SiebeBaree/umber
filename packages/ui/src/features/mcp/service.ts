import { mediaExtension } from '../../lib/media'
import {
    assetCapabilitiesOf,
    durationOptions,
    IMAGE_MODELS,
    offerFor,
    outputLimit,
    VIDEO_MODELS,
    type ImageModel,
    type Model,
    type VideoModel,
} from '../create/catalog'
import { estimateCost } from '../create/pricing'
import { defaultSettingsFor } from '../create/settings/reconcile'
import { getCreation } from '../gallery/creations-db'
import type { CreationRecord } from '../gallery/records'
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
import { costOf, parseRequest } from './request'

/** What one image or one second costs with the defaults, for an agent to choose by. */
function defaultPrice(model: Model) {
    const usd = estimateCost(model, { ...defaultSettingsFor(model), durationSeconds: 1 })
    if (usd === null) return null
    // The catalog's decimals do not survive floating point, and nobody needs 0.30000000000000004.
    return { usd: Number(usd.toFixed(4)), per: model.kind === 'image' ? 'image' : 'second' }
}

function describeModel(model: Model, paidThrough: string) {
    return {
        id: model.id,
        name: model.name,
        providerId: model.provider,
        paidThrough,
        bestFor: model.bestFor,
        restriction: model.restriction,
        defaultPrice: defaultPrice(model),
        aspectRatios: model.aspectRatios,
        resolutions: model.resolutions,
        ...(model.kind === 'image' ? imageOptions(model) : videoOptions(model)),
    }
}

function imageOptions(model: ImageModel) {
    const { aspectRatio, quality, resolution } = defaultSettingsFor(model)
    return {
        qualities: model.quality?.options ?? [],
        maxOutputs: outputLimit(model),
        references: model.references,
        defaults: {
            aspectRatio,
            resolution,
            quality: model.quality === undefined ? null : quality,
            count: 1,
        },
    }
}

function videoOptions(model: VideoModel) {
    const { aspectRatio, durationSeconds, resolution } = defaultSettingsFor(model)
    const { frames, lastFrame, maxReferences, types } = assetCapabilitiesOf(model)
    return {
        durations: durationOptions(model.durations),
        firstFrame: frames,
        lastFrame,
        references: { max: maxReferences, types },
        defaults: { aspectRatio, resolution, durationSeconds },
    }
}

function listModels(kind: MediaKind, keys: KeysApi): McpCalls['models']['output'] {
    const models: readonly Model[] = kind === 'image' ? IMAGE_MODELS : VIDEO_MODELS
    // As the connected key sells it, so an agent is never offered a size that key lacks.
    const offers = models.flatMap((model) => offerFor(model, keys.connectedProviders) ?? [])
    const usable = new Set(offers.map(({ model }) => model.id))
    return {
        connected: offers.map(({ model, via }) => describeModel(model, via)),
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
    const estimate = costOf(input)
    const result = await generation.start({ ...input, by: 'agent' })
    if ('error' in result) throw new AgentError(result.error, result.charged)
    const { maybeCharged, outcome } = result
    const charges = outcome.outputs.flatMap(({ cost }) => cost ?? [])
    const charged = charges.length === 0 ? null : charges.reduce((sum, usd) => sum + usd, 0)
    const each = estimate.estimatedCost
    const landed = charged ?? (each === null ? null : each * outcome.outputs.length)
    return {
        ...estimate,
        // Next to an image that may still be billed, the price of the others is not the bill.
        chargedCost: maybeCharged === 0 ? charged : null,
        // Fewer outputs than requested may land. The rest counts only where it may be billed.
        estimatedTotalCost: landed === null ? null : landed + (each ?? 0) * maybeCharged,
        details: {
            modelId: outcome.modelId,
            modelName: outcome.modelName,
            aspectRatio: outcome.ratio,
            resolution: outcome.resolution,
            quality: outcome.quality,
            durationSeconds: outcome.durationSeconds,
            generationMs: outcome.generationMs,
            requestedCount: outcome.count,
            savedToGallery: outcome.isStored,
            failures: result.failures,
        },
        outputs: await Promise.all(outcome.outputs.map((output) => mediaFile(output))),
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
            return {
                ...costOf(input),
                settings: input.settings,
                modelName: input.model.name,
                connected: keys.connectedProviders.has(input.via),
            }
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
        return error instanceof AgentError
            ? { ok: false, message: error.message, charged: error.charged }
            : { ok: false, message: null }
    }
}
