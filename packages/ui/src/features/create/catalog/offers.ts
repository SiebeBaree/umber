import { OPENROUTER_LISTINGS, RUNWAY_LISTINGS, type Listing } from './listings'
import {
    PROVIDER_IDS,
    type ImageModel,
    type Model,
    type ProviderId,
    type VideoModel,
} from './types'

/**
 * Who a model can be bought from.
 *
 * A model runs on its maker's own key, on OpenRouter or on a Runway key, and
 * each of them sells it a little differently. An offer is the model as one key
 * sells it: the same model with that seller's sizes, limits and price. Every
 * picker and every estimate reads the offer, so a setting the seller dropped is
 * never on screen and the price is always the one that key is billed.
 */
export interface Offer<M extends Model = Model> {
    /** Whose key pays for the run. */
    readonly via: ProviderId
    readonly model: M
    /** The seller's own name for the model. Absent on the maker's own key. */
    readonly listingId?: string
}

/** Makers nobody can buy a key from directly. */
const PROVIDERS_WITH_KEYS: ReadonlySet<string> = new Set(PROVIDER_IDS)

function isProvider(id: string): id is ProviderId {
    return PROVIDERS_WITH_KEYS.has(id)
}

/** The model with whatever the seller does differently laid over it. */
function asListed(model: Model, via: ProviderId, { id, image, video }: Listing): Offer {
    return {
        via,
        listingId: id,
        model: model.kind === 'image' ? { ...model, ...image } : { ...model, ...video },
    }
}

/**
 * Every way to buy a model, in the order Umber prefers them: the maker's own
 * key, then OpenRouter, then Runway. The list is only ever a choice of what to
 * offer. A run that fails is never sent to the next one by itself, because that
 * would charge a second time at another price.
 */
export function offersOf(model: Model): readonly Offer[] {
    const openRouter = OPENROUTER_LISTINGS[model.id]
    const runway = RUNWAY_LISTINGS[model.id]

    return [
        ...(isProvider(model.provider) ? [{ via: model.provider, model }] : []),
        ...(openRouter === undefined ? [] : [asListed(model, 'openrouter', openRouter)]),
        ...(runway === undefined ? [] : [asListed(model, 'runway', runway)]),
    ]
}

/** The offer a run would use with these keys, or undefined when none of them sells it. */
export function offerFor(model: Model, connected: ReadonlySet<string>): Offer | undefined {
    return offersOf(model).find((offer) => connected.has(offer.via))
}

/**
 * The offer to show and to run: the best one these keys can buy, or the first
 * one on the list while no key can. Every model has at least one seller, which
 * the catalog tests hold it to.
 */
export function bestOffer(model: ImageModel, connected: ReadonlySet<string>): Offer<ImageModel>
export function bestOffer(model: VideoModel, connected: ReadonlySet<string>): Offer<VideoModel>
export function bestOffer(model: Model, connected: ReadonlySet<string>): Offer
export function bestOffer(model: Model, connected: ReadonlySet<string>): Offer {
    const [first] = offersOf(model)
    const offer = offerFor(model, connected) ?? first

    if (offer === undefined) {
        throw new Error(`Nobody sells ${model.name}`)
    }

    return offer
}
