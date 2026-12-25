import { bestOffer, IMAGE_MODELS, offerFor, type ImageModel, type Offer } from '../create/catalog'
import { reconcileToModel } from '../create/settings/reconcile'
import type { ModeSettings } from '../create/settings/schema'
import { PICTURE_MODEL } from '../templates/template-model'
import { toHex } from './colour'
import type { Direction } from './layout'
import type { Look } from './palette'

/**
 * The one thing in a kit a model makes: a picture to stand behind the boards.
 * It gets the colours in words and never sees the screenshots.
 */

/** What it makes when nobody says what. Shown as the example in the field. */
export const ANY_SCENE = 'Soft hills in morning haze'

/** On the model the other templates use, or else on whatever the connected keys do sell. */
export function sceneOffer(connected: ReadonlySet<string>): Offer<ImageModel> {
    const sold = [PICTURE_MODEL, ...IMAGE_MODELS].find(
        (model) => offerFor(model, connected) !== undefined,
    )

    return bestOffer(sold ?? PICTURE_MODEL, connected)
}

/** As wide as the model goes, because one picture runs behind the whole row. */
export function sceneSettings(model: ImageModel): ModeSettings {
    const wide = model.aspectRatios.find((ratio) => ratio === '21:9') ?? '16:9'

    return reconcileToModel(
        {
            modelId: model.id,
            aspectRatio: wide,
            resolution: '2K',
            quality: 'medium',
            outputCount: 1,
            durationSeconds: 1,
        },
        model,
    )
}

export function scenePrompt(idea: string, look: Look, direction: Direction): string {
    const light = look.background.l > 0.7 ? 'Bright, pale' : 'Dark, quiet'
    const empty = direction === 'close' ? 'lower' : 'upper'

    return [
        `${idea.trim() === '' ? ANY_SCENE : idea.trim()}.`,
        `A very wide background photograph. ${light} and even from the left edge to the right edge, with colours close to ${toHex(look.background)}.`,
        `The ${empty} third is almost empty, so that text can stand on it. Soft focus, natural light, gentle depth.`,
        'No people, text, letters, logos, phones, screens or frames.',
    ].join(' ')
}
