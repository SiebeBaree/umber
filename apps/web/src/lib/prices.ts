import {
    durationOptions,
    IMAGE_MODELS,
    isImageModel,
    type Model,
    offersOf,
    type Price,
    priceAt,
    PROVIDER_IDS,
    type ProviderId,
    PROVIDERS,
    VIDEO_MODELS,
    type VideoModel,
} from '@umber/ui/catalog'

/*
 * What the price pages show, worked out from the price rules the app itself
 * estimates with. Nothing here is typed over by hand, so the site and the
 * button in the app always name the same price.
 */

/** The day the catalog's prices were last held against the makers' own pages. */
export const PRICES_CHECKED = '2026-12-22'

/** One quality of a model: USD for a square image or a second of video, per size. */
export interface PriceRow {
    /** Null where the model has no quality setting. */
    readonly quality: string | null
    readonly prices: readonly { readonly size: string; readonly usd: number }[]
}

/** The price rule per quality, without the ones that have no fixed price. */
function ratesOf(model: Model): readonly { quality: string | null; rate: Price }[] {
    if (!isImageModel(model)) {
        return model.pricePerSecond === null ? [] : [{ quality: null, rate: model.pricePerSecond }]
    }

    if (model.quality === undefined) {
        return model.pricePerImage === null ? [] : [{ quality: null, rate: model.pricePerImage }]
    }

    const { options, pricePerImage } = model.quality

    return options.flatMap((quality) => {
        const rate = pricePerImage[quality] ?? model.pricePerImage

        return rate === null ? [] : [{ quality, rate }]
    })
}

/** What a model costs without references. Empty when its price cannot be known ahead. */
export function priceRows(model: Model): readonly PriceRow[] {
    return ratesOf(model).map(({ quality, rate }) => ({
        quality,
        prices: model.resolutions.map((resolution) => ({
            size: resolution,
            usd: priceAt(
                rate,
                {
                    resolution,
                    ratio: isImageModel(model) ? '1:1' : '16:9',
                    quality: quality ?? '',
                    references: 0,
                },
                model.resolutions[0],
            ),
        })),
    }))
}

/** The lowest and highest price for one size, over every quality. */
export function priceRange(
    rows: readonly PriceRow[],
    size: string,
): { readonly from: number; readonly to: number } | null {
    const prices = rows.flatMap((row) =>
        row.prices.filter((price) => price.size === size).map(({ usd }) => usd),
    )

    return prices.length === 0 ? null : { from: Math.min(...prices), to: Math.max(...prices) }
}

/** A model as one key sells it. */
export interface Seller {
    readonly via: ProviderId
    readonly name: string
    readonly model: Model
    readonly rows: readonly PriceRow[]
}

export interface PricedModel {
    readonly model: Model
    /** In the order Umber buys: the maker first, unless it sells no keys. */
    readonly sellers: readonly [Seller, ...Seller[]]
}

/** Everyone who sells a model, also without naming a price. */
function sellersOf(model: Model): readonly Seller[] {
    return offersOf(model).map((offer) => ({
        via: offer.via,
        name: PROVIDERS[offer.via].name,
        model: offer.model,
        rows: priceRows(offer.model),
    }))
}

function pricedModel(model: Model): readonly PricedModel[] {
    const [first, ...others] = sellersOf(model).filter(({ rows }) => rows.length > 0)

    return first === undefined ? [] : [{ model, sellers: [first, ...others] }]
}

const MODELS = [...IMAGE_MODELS, ...VIDEO_MODELS]

/** Every model with a price. Each one has a page under /prices. */
export const PRICED_MODELS = MODELS.flatMap((model) => pricedModel(model))

/**
 * What one image, or one second of video, costs at a size. The copy names a
 * few models by id, and this fails the build once the app no longer has one.
 */
export function priceOf(id: string, size: string) {
    const priced = PRICED_MODELS.find(({ model }) => model.id === id)
    const range = priced && priceRange(priced.sellers[0].rows, size)
    if (!range) {
        throw new Error(`The site names ${id} at ${size}, which the catalog has no price for`)
    }

    return { name: priced.model.name, lab: PROVIDERS[priced.model.provider].name, usd: range.from }
}

/** Clip lengths worth a price: 5 and 10 seconds where the model makes them, and its longest. */
export function clipLengths(model: VideoModel): readonly number[] {
    const options = durationOptions(model.durations)
    const longest = Math.max(...options)

    return [...new Set([...[5, 10].filter((seconds) => options.includes(seconds)), longest])]
}

/** What to know before you buy from a seller. */
export const SELLER_NOTES: Readonly<Partial<Record<ProviderId, string>>> = {
    openrouter: 'OpenRouter adds a fee when you buy credit. $5 of credit costs $5.80.',
    runway: 'Runway sells credit from $10.',
    kuaishou: 'Kling sells prepaid packages. A Runway key runs most Kling models too.',
    bytedance:
        'ByteDance sells no keys in the US, and Seedance needs a balance over $30. OpenRouter needs neither.',
}

/** What one key can run, and the cheapest it can do. */
export interface KeyReach {
    readonly id: ProviderId
    readonly name: string
    readonly images: number
    readonly videos: number
    /** USD for its cheapest image and its cheapest second of video, null when it names no price. */
    readonly imageFrom: number | null
    readonly secondFrom: number | null
}

/** The lowest price over a few models, null without any. */
function cheapest(sellers: readonly Seller[]): number | null {
    const prices = sellers.flatMap(({ rows }) =>
        rows.flatMap((row) => row.prices.map(({ usd }) => usd)),
    )

    return prices.length === 0 ? null : Math.min(...prices)
}

const SELLERS = MODELS.flatMap((model) => sellersOf(model))

function reachOf(id: ProviderId): KeyReach {
    const sold = SELLERS.filter(({ via }) => via === id)
    const images = sold.filter(({ model }) => isImageModel(model))
    const videos = sold.filter(({ model }) => !isImageModel(model))

    return {
        id,
        name: PROVIDERS[id].name,
        images: images.length,
        videos: videos.length,
        imageFrom: cheapest(images),
        secondFrom: cheapest(videos),
    }
}

/** Every key that runs something, the one with the most models first. */
export const KEYS: readonly KeyReach[] = PROVIDER_IDS.map((id) => reachOf(id))
    .filter(({ images, videos }) => images + videos > 0)
    .toSorted((a, b) => b.images + b.videos - (a.images + a.videos))

const DOLLARS = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 3,
})
const PART_OF_A_CENT = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 4,
})

/** A price to a tenth of a cent, or finer below one cent, where that is most of it. */
export function formatPrice(usd: number): string {
    return (usd < 0.01 ? PART_OF_A_CENT : DOLLARS).format(usd)
}
