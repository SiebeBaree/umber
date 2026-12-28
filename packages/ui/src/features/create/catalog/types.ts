/**
 * The shape of Umber's model catalog.
 *
 * Capabilities are declared per model rather than per mode, because what a model
 * accepts is the only thing that may ever populate the composer's pickers — a
 * model that cannot render 4K must not be able to be asked for it.
 */

/** Everyone Umber can hold a key for. */
export const PROVIDER_IDS = [
    'openrouter',
    'google',
    'openai',
    'blackForestLabs',
    'bytedance',
    'kuaishou',
    'alibaba',
    'runway',
    'ideogram',
    'recraft',
    'minimax',
    'xai',
    'imagineart',
    'higgsfield',
] as const

export type ProviderId = (typeof PROVIDER_IDS)[number]

/** Whoever made a model. Some makers sell no key, so their models go through a key that resells them. */
export type MakerId =
    | Exclude<ProviderId, 'openrouter'>
    | 'meta'
    | 'microsoft'
    | 'pixverse'
    | 'heygen'
    | 'sourceful'
    | 'tbc'

/** Anyone with a name and a logo here: they make models, sell keys or both. */
export type CompanyId = MakerId | ProviderId

export interface Company {
    readonly id: CompanyId
    /** The company, not the model family — models are grouped under this. */
    readonly name: string
}

export type AspectRatio = `${number}:${number}`

/**
 * The two sides of a ratio, parsed once and validated loudly — the single way
 * callers read the `w:h` encoding, mirroring what `durationOptions` is for
 * `DurationRule`. Throwing beats a silent fallback: a malformed ratio fed to
 * layout maths would otherwise surface as NaN geometry far from the mistake.
 */
export function ratioParts(ratio: AspectRatio): {
    readonly width: number
    readonly height: number
} {
    const [widthPart, heightPart] = ratio.split(':')
    const width = Number(widthPart)
    const height = Number(heightPart)

    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
        throw new Error(`Malformed aspect ratio: ${ratio}`)
    }

    return { width, height }
}

/** How wide it is for its height. */
export function ratioOf(ratio: AspectRatio): number {
    const { height, width } = ratioParts(ratio)

    return width / height
}

// Kling Image 4.0 and Nano Banana 3 render an 8K tier. Higgsfield names its
// picture sizes the way a video does.
export type ImageResolution = '720p' | '1K' | '1080p' | '2K' | '4K' | '8K'
// MiniMax renders a 768-line tier and a 2K tier that no one else names, so
// both sit in the union alongside the common broadcast tiers.
type VideoResolution = '480p' | '720p' | '768p' | '1080p' | '2K' | '4K'

/**
 * The render-effort tiers some models expose. Quality is priced per tier, so a
 * model that supports it carries its own price table instead of one figure.
 */
export type ImageQuality = 'low' | 'medium' | 'high' | 'xhigh' | 'max' | 'auto'

interface QualityRule {
    readonly options: readonly [ImageQuality, ...ImageQuality[]]
    /** USD for one image per tier, falling back to the model price when absent. */
    readonly pricePerImage: Readonly<Partial<Record<ImageQuality, Price>>>
}

/** Everything about a run that a vendor might charge differently for. */
export interface PriceContext {
    readonly resolution: string
    readonly ratio: AspectRatio
    readonly quality: string
    /** Reference images attached, which some vendors bill for. */
    readonly references: number
    /**
     * Images the run returns, for vendors that bill references once per
     * request rather than once per image. Absent means one.
     */
    readonly outputs?: number
}

/**
 * USD for one unit of output, meaning one image or one second of video.
 *
 * Vendors are split on how output size enters the bill. A single number is a
 * model that charges the same whatever it renders, a table is one that charges
 * per resolution tier, and a function is one that genuinely computes it, as
 * OpenAI does from output tokens and Black Forest Labs by the megapixel.
 * Every form is the vendor's own published rate, never an extrapolation.
 */
export type Price = number | Readonly<Record<string, number>> | ((context: PriceContext) => number)

/** The figure that applies to `context`, falling back to the model's cheapest tier. */
export function priceAt(price: Price, context: PriceContext, cheapest: string): number {
    if (typeof price === 'number') {
        return price
    }

    if (typeof price === 'function') {
        return price(context)
    }

    return price[context.resolution] ?? price[cheapest] ?? 0
}

/**
 * What a video model accepts for clip length. Some publish a handful of fixed
 * lengths, others any whole second inside a range, so both are expressible.
 */
type DurationRule =
    | { readonly kind: 'list'; readonly seconds: readonly [number, ...number[]] }
    | { readonly kind: 'range'; readonly min: number; readonly max: number; readonly step: number }

/** Every allowed length, ascending — the single way callers read a rule. */
export function durationOptions(rule: DurationRule): readonly number[] {
    if (rule.kind === 'list') {
        return rule.seconds
    }

    const options: number[] = []
    for (let seconds = rule.min; seconds <= rule.max; seconds += rule.step) {
        options.push(seconds)
    }

    return options
}

/**
 * What an image model accepts alongside the prompt. Declared per model for the
 * same reason as every other capability here: the picker must not offer an
 * upload the API would reject, and the reconciler needs the numbers to trim an
 * attachment set when the user switches to a stricter model.
 */
export interface ImageReferenceRule {
    /** Most reference images the API takes in one request. Zero means none. */
    readonly max: number
    /** MIME types the API accepts. Empty when `max` is zero. */
    readonly types: readonly string[]
}

/**
 * The stills a video model can be handed. Nearly every model animates a
 * supplied first frame, so only the exception says so. What varies is the
 * closing frame, and reference images that guide style or subject without
 * being a frame.
 */
interface VideoAssetRule {
    /** Set where the API has no frame slots, so a still can only go in as a reference. */
    readonly firstFrame?: false
    /** Whether the API takes an end frame to render towards. */
    readonly lastFrame: boolean
    /** Most style/subject reference images accepted beyond the frames. */
    readonly referenceImages: number
    /** MIME types the API accepts for any of these inputs. */
    readonly types: readonly string[]
}

interface ModelBase {
    readonly id: string
    readonly name: string
    /** Who made it. Whose key pays for a run is the offer's business, see `offers.ts`. */
    readonly provider: MakerId
    /** Set once the maker has named the day it switches the model off. */
    readonly retirement?: {
        /** ISO date of the last day it runs. Past it the model leaves the picker. */
        readonly on: string
        /** Catalog id of the model to use instead. */
        readonly replacedBy: string
    }
    /**
     * Catalog id of the version that came after this one, whatever it costs. The list
     * of models folds this one away for it, and it still runs like any other.
     */
    readonly succeededBy?: string
    /** One sentence for a restriction the maker sets, like a place it may not be used. */
    readonly restriction?: string
    /** What it does best, in 2 to 5 words. Only on models worth recommending. */
    readonly bestFor?: string
    /**
     * Ordering key within a provider, newest first. Uses the public release date
     * when known, otherwise the date first verified in the catalog. An ISO date rather than a
     * version string, because version schemes differ between vendors.
     */
    readonly releasedOn: string
    readonly aspectRatios: readonly [AspectRatio, ...AspectRatio[]]
}

/** The most pictures one send asks a model for, also when it can make more. */
export const MOST_OUTPUTS = 4

export function outputLimit({ maxOutputs }: ImageModel): number {
    return Math.min(MOST_OUTPUTS, maxOutputs)
}

export interface ImageModel extends ModelBase {
    readonly kind: 'image'
    readonly resolutions: readonly [ImageResolution, ...ImageResolution[]]
    /** Most images this model will return in one request, see `outputLimit`. */
    readonly maxOutputs: number
    /**
     * Set where a request can name any shape, not only a listed one: how many
     * times its short side the long side may be. False for a reseller that has
     * a list of sizes for a model its maker draws in any shape.
     */
    readonly freeShape?: number | false
    /** What the model accepts as reference images. */
    readonly references: ImageReferenceRule
    /** USD for one image, or null when no reliable estimate is available. */
    readonly pricePerImage: Price | null
    /** Present only when the model trades render quality against price. */
    readonly quality?: QualityRule
    /** Only where editing a picture is billed differently from drawing one. */
    readonly pricePerImageFromImage?: Price
}

export interface VideoModel extends ModelBase {
    readonly kind: 'video'
    readonly resolutions: readonly [VideoResolution, ...VideoResolution[]]
    readonly durations: DurationRule
    /** The stills the model can be handed alongside the prompt. */
    readonly assets: VideoAssetRule
    /** USD for one second of finished clip. */
    readonly pricePerSecond: Price | null
    /** Only where animating a still is billed differently from text alone. */
    readonly pricePerSecondFromImage?: Price
    /**
     * A per-run charge for each supplied still beyond a free allowance, as
     * MiniMax bills frames and reference images on top of the clip.
     */
    readonly inputImagePrice?: { readonly free: number; readonly each: number }
}

export type Model = ImageModel | VideoModel

/**
 * A model's attachment rules flattened into one shape, so the composer never
 * branches on the model kind to know what the picker may offer.
 */
export interface AssetCapabilities {
    /** Whether start and end frame slots exist at all — video models only. */
    readonly frames: boolean
    /** Whether the end frame slot exists. Never true without `frames`. */
    readonly lastFrame: boolean
    /** Most plain reference images the model takes. */
    readonly maxReferences: number
    /** Accepted MIME types, ready for an `<input accept>`. */
    readonly types: readonly string[]
}

export function assetCapabilitiesOf(model: Model): AssetCapabilities {
    if (model.kind === 'image') {
        return {
            frames: false,
            lastFrame: false,
            maxReferences: model.references.max,
            types: model.references.types,
        }
    }

    return {
        frames: model.assets.firstFrame !== false,
        lastFrame: model.assets.lastFrame,
        maxReferences: model.assets.referenceImages,
        types: model.assets.types,
    }
}
