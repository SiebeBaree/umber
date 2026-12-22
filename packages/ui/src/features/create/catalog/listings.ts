import type { ImageModel, VideoModel } from './types'

/**
 * What OpenRouter and Runway sell, by catalog id.
 *
 * Data rather than code, because sellers add and drop models without notice:
 * OpenRouter took every Kling model down in one day. An entry names the model
 * the way the seller does, plus only what the seller does differently from the
 * maker.
 */

type Differs<M extends ImageModel | VideoModel> = Partial<
    Omit<M, 'id' | 'kind' | 'name' | 'provider' | 'releasedOn'>
>

export interface Listing {
    /** The seller's own name for the model, as its API takes it. */
    readonly id: string
    readonly image?: Differs<ImageModel>
    readonly video?: Differs<VideoModel>
}

export const OPENROUTER_LISTINGS: Readonly<Record<string, Listing>> = {}

/** Only what OpenRouter does not sell. Runway asks more than the maker for the rest. */
export const RUNWAY_LISTINGS: Readonly<Record<string, Listing>> = {}
