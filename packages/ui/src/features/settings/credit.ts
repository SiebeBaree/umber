import { offersOf, type Model } from '../create/catalog'
import { estimateCost } from '../create/pricing'
import { reconcileToModel } from '../create/settings/reconcile'
import type { ModeSettings } from '../create/settings/schema'

/** OpenRouter adds a fee when credit is bought, so $5 to spend is billed as $5.80. */
const CREDIT = '$5 of credit costs $5.80'

/** The last dollar cannot be spent: under $1 OpenRouter runs no pictures or video. */
const USABLE = 4

/** Rounded down to a figure that sounds like the estimate it is. */
function roughly(count: number): number {
    const step = count >= 100 ? 50 : count >= 20 ? 10 : 1

    return Math.floor(count / step) * step
}

/**
 * What a first purchase at OpenRouter gets, in one sentence. It counts in the
 * pictures or clips that are about to be made, unless nobody knows their price
 * beforehand.
 */
export function creditSentence(model?: Model, settings?: ModeSettings): string {
    const offer = model && offersOf(model).find(({ via }) => via === 'openrouter')

    const price =
        offer === undefined || settings === undefined
            ? null
            : estimateCost(offer.model, {
                  ...reconcileToModel(settings, offer.model),
                  outputCount: 1,
              })
    // A cent of a cent of rounding must not cost a picture.
    const count = price === null || price <= 0 ? 0 : roughly(USABLE / price + 1e-6)

    return count < 2
        ? `${CREDIT} and runs almost every model.`
        : `${CREDIT} and is enough for about ${count} ${model?.kind === 'video' ? 'clips' : 'pictures'}.`
}
