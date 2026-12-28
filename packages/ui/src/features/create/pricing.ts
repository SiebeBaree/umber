import { isImageModel, priceAt, type Model, type Price, type PriceContext } from './catalog'
import type { ModeSettings } from './settings/schema'

/**
 * The estimate on the button that sends.
 *
 * Deliberately a pure function of the current settings: every control that
 * changes cost (resolution, shape, quality, image count, clip length, whether
 * a reference is attached) moves this number, so the button always reflects
 * what the next run would actually charge.
 *
 * Every figure comes from the catalog, which carries each vendor's own
 * published rate. Nothing here scales one tier off another, so a model that
 * charges the same at every resolution correctly shows a flat price.
 */

/** What one image or one second costs, given everything that can change it. */
function unitPrice(model: Model, context: PriceContext): number | null {
    const cheapest = model.resolutions[0]
    const fromImage = context.references > 0

    if (!isImageModel(model)) {
        const rate: Price | null =
            fromImage && model.pricePerSecondFromImage !== undefined
                ? model.pricePerSecondFromImage
                : model.pricePerSecond

        return rate === null ? null : priceAt(rate, context, cheapest)
    }

    // A tiered model is priced off the chosen quality; `reconcileToModel`
    // guarantees the tier is one the model offers.
    if (model.quality !== undefined) {
        const tiers: Readonly<Record<string, Price | null | undefined>> =
            model.quality.pricePerImage
        const rate = tiers[context.quality] ?? model.pricePerImage

        return rate === null ? null : priceAt(rate, context, cheapest)
    }

    const rate =
        fromImage && model.pricePerImageFromImage !== undefined
            ? model.pricePerImageFromImage
            : model.pricePerImage

    return rate === null ? null : priceAt(rate, context, cheapest)
}

export function estimateCost(model: Model, settings: ModeSettings, references = 0): number | null {
    if (settings.aspectRatio === 'first-image') return null
    const context: PriceContext = {
        resolution: settings.resolution,
        ratio: settings.aspectRatio,
        quality: settings.quality,
        references,
        ...(isImageModel(model) ? { outputs: settings.outputCount } : {}),
    }

    const unit = unitPrice(model, context)

    if (unit === null) {
        return null
    }

    if (!isImageModel(model)) {
        // Some vendors bill supplied stills beyond a free allowance on top of the clip.
        const stills = model.inputImagePrice
        const stillsCost =
            stills === undefined ? 0 : Math.max(0, references - stills.free) * stills.each

        return unit * settings.durationSeconds + stillsCost
    }

    return unit * settings.outputCount
}

/**
 * What one output of a run costs. Shared out from the whole run, because some
 * makers bill the references once however many images come back: priced as a run
 * of its own, each image would pay for them again.
 */
export function estimateEach(model: Model, settings: ModeSettings, references = 0): number | null {
    const total = estimateCost(model, settings, references)

    return total === null || !isImageModel(model) ? total : total / settings.outputCount
}

/**
 * Cents, with a `~` whenever the rounding actually hides something.
 *
 * Three images at $0.476 is shown as `~$1.43` while one at $0.14 is shown as a
 * flat `$0.14`: the tilde marks a figure that has been rounded, so an exact
 * price is never dressed up as an estimate, nor the reverse. Anything under a
 * cent would round to `$0.00` and read as free, so it gets its own form.
 */
export function formatCost(amount: number | null): string {
    if (amount === null) {
        return 'Cost varies'
    }

    if (amount > 0 && amount < 0.005) {
        return '<$0.01'
    }

    const rounded = Math.round(amount * 100) / 100
    // A tolerance, not equality: the catalog's decimals do not survive binary
    // floating point, so 0.28 × 2.2 × 5 lands a hair off its own exact 3.08.
    const isExact = Math.abs(rounded - amount) < 1e-9

    return `${isExact ? '' : '~'}$${rounded.toFixed(2)}`
}

/** "about $0.13", for a price in a sentence. */
export function spelled(price: string): string {
    return price.replace('~', 'about ').replace('<', 'less than ')
}
