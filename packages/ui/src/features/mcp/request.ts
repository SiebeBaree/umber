import {
    assetCapabilitiesOf,
    bestOffer,
    durationOptions,
    IMAGE_MODELS,
    outputLimit,
    VIDEO_MODELS,
    type ImageModel,
    type Model,
    type VideoModel,
} from '../create/catalog'
import { firstImageRatio } from '../create/first-image-ratio'
import { estimateCost, estimateEach } from '../create/pricing'
import { defaultSettingsFor } from '../create/settings/reconcile'
import type { RunSettings } from '../create/settings/schema'
import { fileCount, type StartInput } from '../generate/job'
import {
    AgentError,
    type CostEstimate,
    type GenerationRequest,
    type ImageRequest,
    type ReferenceImage,
    type VideoRequest,
} from './contract'

function referenceFile({ bytes, mediaType, name }: ReferenceImage): File {
    return new File([bytes], name, { type: mediaType })
}

/** Applies the controls both kinds share: an exact listed resolution and aspect ratio. */
function shared(request: GenerationRequest, model: Model, settings: RunSettings) {
    if (request.resolution !== undefined) {
        if (!model.resolutions.some((value) => value === request.resolution))
            throw new AgentError('Use a resolution that list_models gives for this model.')
        settings.resolution = request.resolution
    }
    if (request.aspectRatio !== undefined && request.aspectRatio !== 'first-image') {
        const listed = model.aspectRatios.find((value) => value === request.aspectRatio)
        if (listed === undefined)
            throw new AgentError(
                model.kind === 'image'
                    ? 'Use an aspect ratio that list_models gives for this model, or first-image with a reference.'
                    : 'Use an aspect ratio that list_models gives for this model.',
            )
        settings.aspectRatio = listed
    }
}

function imageSettings(request: ImageRequest, model: ImageModel) {
    const settings = { ...defaultSettingsFor(model), outputCount: request.count }
    if (request.count > model.maxOutputs)
        throw new AgentError(`${model.name} allows up to ${outputLimit(model)} images.`)
    shared(request, model, settings)
    if (request.quality !== undefined) {
        if (!model.quality?.options.some((value) => value === request.quality))
            throw new AgentError(
                'Use a quality that list_models gives for this model. Omit quality if the list is empty.',
            )
        settings.quality = request.quality
    }
    if (
        request.references.length > model.references.max ||
        request.references.some(
            (reference) => !model.references.types.includes(reference.mediaType),
        )
    ) {
        throw new AgentError(
            'Use the reference count and media types that list_models gives for this model.',
        )
    }
    return settings
}

/** Reject unsupported controls before a provider can incur a charge. */
async function parseImageRequest(
    request: ImageRequest,
    connected: ReadonlySet<string>,
): Promise<StartInput> {
    const listed = IMAGE_MODELS.find((candidate) => candidate.id === request.model)
    if (listed === undefined)
        throw new AgentError(
            'Unknown image model. Use an id from list_models. Video models need the video tools.',
        )
    const { model, ...seller } = bestOffer(listed, connected)
    const settings = imageSettings(request, model)
    const references = request.references.map(referenceFile)
    if (request.aspectRatio === 'first-image') {
        settings.aspectRatio = await firstImageRatio(references[0], model).catch(
            (error: unknown) => {
                throw new AgentError(
                    error instanceof Error
                        ? error.message
                        : 'Umber could not read the first image.',
                )
            },
        )
    }
    return {
        ...seller,
        model,
        prompt: request.prompt,
        settings,
        references,
        runId: request.runId,
        askedAt: request.askedAt,
    }
}

/** The stills of a clip: only into slots the model has, and only in formats it reads. */
function checkStills({ firstFrame, lastFrame, references }: VideoRequest, model: VideoModel) {
    const takes = assetCapabilitiesOf(model)
    if (firstFrame !== undefined && !takes.frames)
        throw new AgentError(
            `${model.name} takes no first frame. Send the image as a reference, or use a model where list_models says firstFrame is true.`,
        )
    if (lastFrame !== undefined && !takes.lastFrame)
        throw new AgentError(
            `${model.name} takes no last frame. Use a model where list_models says lastFrame is true.`,
        )
    if (lastFrame !== undefined && firstFrame === undefined)
        throw new AgentError('A lastFrame needs a firstFrame.')
    const stills = [firstFrame, lastFrame, ...references].filter((image) => image !== undefined)
    if (
        references.length > takes.maxReferences ||
        stills.some((image) => !takes.types.includes(image.mediaType))
    )
        throw new AgentError(
            'Use the reference count and media types that list_models gives for this model.',
        )
}

function videoSettings(request: VideoRequest, model: VideoModel) {
    const settings = defaultSettingsFor(model)
    if (request.aspectRatio === 'first-image')
        throw new AgentError('Use an aspect ratio that list_models gives for this model.')
    shared(request, model, settings)
    if (request.durationSeconds !== undefined) {
        if (!durationOptions(model.durations).includes(request.durationSeconds))
            throw new AgentError('Use a duration that list_models gives for this model.')
        settings.durationSeconds = request.durationSeconds
    }
    checkStills(request, model)
    return settings
}

/** The video counterpart of `parseImageRequest`, with the composer's frame slots. */
function parseVideoRequest(request: VideoRequest, connected: ReadonlySet<string>): StartInput {
    const listed = VIDEO_MODELS.find((candidate) => candidate.id === request.model)
    if (listed === undefined)
        throw new AgentError(
            'Unknown video model. Use an id from list_models. Image models need the image tools.',
        )
    const { model, ...seller } = bestOffer(listed, connected)
    return {
        ...seller,
        model,
        prompt: request.prompt,
        settings: videoSettings(request, model),
        references: request.references.map(referenceFile),
        ...(request.firstFrame === undefined
            ? {}
            : { firstFrame: referenceFile(request.firstFrame) }),
        ...(request.lastFrame === undefined ? {} : { lastFrame: referenceFile(request.lastFrame) }),
    }
}

/** Checks an agent's request against its model and turns it into the composer's own input. */
export async function parseRequest(
    request: GenerationRequest,
    connected: ReadonlySet<string>,
): Promise<StartInput> {
    return request.kind === 'image'
        ? await parseImageRequest(request, connected)
        : parseVideoRequest(request, connected)
}

/** Same figures as the button that sends, where every picture that goes along counts. */
export function costOf(input: StartInput): CostEstimate {
    const references = fileCount(input)
    return {
        currency: 'USD',
        estimatedCost: estimateEach(input.model, input.settings, references),
        estimatedTotalCost: estimateCost(input.model, input.settings, references),
        note: 'Catalog estimate, not a provider bill. Input charges may be excluded. Null means unknown.',
    }
}
