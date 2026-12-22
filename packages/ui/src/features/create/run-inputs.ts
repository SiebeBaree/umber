import type { RunFiles, StartInput } from '../generate/job'
import { fitAssets, type AssetSlot, type ComposerAsset } from './asset-fit'
import {
    assetCapabilitiesOf,
    isImageModel,
    type ImageModel,
    type Model,
    type Offer,
} from './catalog'
import { firstImageRatio, imageRatio } from './first-image-ratio'
import { readableBy } from './readable-by'
import { nearestShape } from './settings/nearest-shape'
import type { ModeSettings } from './settings/schema'
import { roomFor, type ComposerSource } from './source'

/** What the composer holds at the moment it sends. */
interface Ask {
    readonly prompt: string
    readonly settings: ModeSettings
    readonly assets: readonly ComposerAsset[]
    readonly source?: ComposerSource | undefined
}

/**
 * The slots dissolve here into what the engine speaks, with the source ahead of
 * the rest. What the model cannot read is converted rather than left out, so
 * the fit is told that every format will do.
 */
async function filesFor(model: Model, { assets, source }: Ask): Promise<RunFiles> {
    const { kept } = fitAssets(assets, { ...roomFor(model, source), types: [] }, model.name)
    const pictures = await Promise.all(
        kept.map(async ({ file, slot }) => ({ slot, file: await readableBy(model, file) })),
    )
    const inSlot = (slot: AssetSlot) =>
        pictures.filter((picture) => picture.slot === slot).map(({ file }) => file)
    const references = inSlot('reference')
    const from = source && (await readableBy(model, source.file))

    return assetCapabilitiesOf(model).frames
        ? {
              references,
              firstFrame: from ?? inSlot('start')[0],
              lastFrame: inSlot('end')[0],
          }
        : { references: from === undefined ? references : [from, ...references] }
}

async function inputFor(offer: Offer, ask: Ask, settings: ModeSettings): Promise<StartInput> {
    return {
        ...offer,
        ...(await filesFor(offer.model, ask)),
        ...(ask.source === undefined
            ? {}
            : {
                  parentId: ask.source.parentId,
                  rootId: ask.source.rootId,
                  version: ask.source.version,
              }),
        prompt: ask.prompt,
        settings,
    }
}

/** What each model of a comparison is asked for: one picture, as close in shape as it gets. */
export function comparedSettings(settings: ModeSettings, model: ImageModel): ModeSettings {
    return { ...nearestShape(settings, model), outputCount: 1 }
}

const isImageOffer = (offer: Offer): offer is Offer<ImageModel> => isImageModel(offer.model)

/** The runs of one comparison, which find each other again by their shared id. */
async function comparedRuns(
    offers: readonly Offer<ImageModel>[],
    ask: Ask,
): Promise<readonly StartInput[]> {
    const compareId = crypto.randomUUID()
    const { settings } = ask
    const shape =
        settings.aspectRatio === 'first-image'
            ? {
                  ...settings,
                  aspectRatio: await imageRatio(ask.source?.file ?? ask.assets[0]?.file),
              }
            : settings

    return Promise.all(
        offers.map(async (offer) => ({
            ...(await inputFor(offer, ask, comparedSettings(shape, offer.model))),
            compareId,
        })),
    )
}

/**
 * Everything one press of send starts. A single model gets exactly what is on
 * screen, or an error when the first image has a shape it cannot make. Several
 * models each get the nearest thing they can do.
 */
export async function runsFor(
    [first, ...others]: readonly [Offer, ...Offer[]],
    ask: Ask,
): Promise<readonly StartInput[]> {
    if (!isImageOffer(first)) {
        return [await inputFor(first, ask, ask.settings)]
    }

    if (others.length > 0) {
        return comparedRuns([first, ...others.filter((offer) => isImageOffer(offer))], ask)
    }

    const input = await inputFor(first, ask, ask.settings)

    if (ask.settings.aspectRatio !== 'first-image') {
        return [input]
    }

    const aspectRatio = await firstImageRatio(input.references[0], first.model)

    return [{ ...input, settings: { ...ask.settings, aspectRatio } }]
}
