import { inTurn, type RunFiles, type StartInput } from '../generate/job'
import { fitAssets, type AssetSlot, type ComposerAsset } from './asset-fit'
import { assetCapabilitiesOf, isImageModel, type Model, type Offer } from './catalog'
import { firstImageRatio, imageRatio } from './first-image-ratio'
import { readableBy } from './readable-by'
import { comparedSettings } from './settings/nearest-shape'
import type { ModeSettings, RunSettings } from './settings/schema'
import { roomFor, type ComposerSource } from './source'

/** What the composer holds at the moment it sends. */
interface Ask {
    readonly prompt: string
    readonly settings: ModeSettings
    readonly assets: readonly ComposerAsset[]
    /** The picture that is changed, with its file open. */
    readonly source?:
        | (Pick<ComposerSource, 'parentId' | 'rootId' | 'version'> & { readonly file: File })
        | undefined
}

/**
 * The slots dissolve here into what the engine speaks, with the source ahead of
 * the rest.
 */
async function filesFor(model: Model, { assets, source }: Ask): Promise<RunFiles> {
    const { kept } = fitAssets(assets, roomFor(model, source !== undefined))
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

/** The settings with the first picture's own shape written out, where that is the shape asked for. */
async function withShape(
    [first, ...others]: readonly Offer[],
    { assets, settings, source }: Ask,
): Promise<RunSettings> {
    const { aspectRatio } = settings

    if (aspectRatio !== 'first-image') {
        return { ...settings, aspectRatio }
    }

    const picture = source?.file ?? assets[0]?.file

    return {
        ...settings,
        // On its own, a model has to make this very shape. In a comparison each comes as close as it can.
        aspectRatio:
            first !== undefined && isImageModel(first.model) && others.length === 0
                ? await firstImageRatio(picture, first.model)
                : await imageRatio(picture),
    }
}

/**
 * Everything one press of send starts, under one shared id. A single model gets
 * exactly what is on screen, or an error when the first image has a shape it
 * cannot make. Several models each get the nearest thing they can do.
 */
export async function runsFor(offers: readonly Offer[], ask: Ask) {
    const runId = crypto.randomUUID()
    const settings = await withShape(offers, ask)
    const { source } = ask
    const askedAt = Date.now()

    const runs = await Promise.all(
        offers.map(async (offer, at): Promise<StartInput> => ({
            ...offer,
            ...(await filesFor(offer.model, ask)),
            runId,
            // Compared models make one picture each, which stay in the order of the models.
            askedAt: inTurn(askedAt, at),
            parentId: source?.parentId,
            rootId: source?.rootId,
            version: source?.version,
            prompt: ask.prompt,
            settings:
                offers.length > 1 && isImageModel(offer.model)
                    ? comparedSettings(settings, offer.model)
                    : settings,
        })),
    )

    return { runId, runs }
}
