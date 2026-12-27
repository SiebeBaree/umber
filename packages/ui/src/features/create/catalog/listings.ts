import { fluxTwoFlexPrice, grokImageTwoPrice, seedreamFiveProPrice } from './price-rules'
import type { AspectRatio, ImageModel, VideoModel } from './types'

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

/** The maker's ratios without 21:9. */
const QWEN_3_RATIOS = [
    '1:1',
    '3:2',
    '2:3',
    '4:3',
    '3:4',
    '16:9',
    '9:16',
] as const satisfies readonly AspectRatio[]

/**
 * From OpenRouter's image and video model lists. It passes most makers' prices
 * through unchanged, launch discounts included, which Umber never counts on.
 */
export const OPENROUTER_LISTINGS: Readonly<Record<string, Listing>> = {
    'nano-banana-3': { id: 'google/gemini-nano-banana-3' },
    'nano-banana-2-1': { id: 'google/gemini-nano-banana-2.1' },
    'nano-banana-2': { id: 'google/gemini-3.1-flash-image' },
    'nano-banana-pro': { id: 'google/gemini-3-pro-image' },
    'nano-banana-2-lite': { id: 'google/gemini-3.1-flash-lite-image' },
    'nano-banana': { id: 'google/gemini-2.5-flash-image' },
    'gpt-image-2.6-flare': { id: 'openai/gpt-image-2.6-flare' },
    'gpt-image-2.6-sunburst': { id: 'openai/gpt-image-2.6-sunburst' },
    'gpt-image-2.5-flare': { id: 'openai/gpt-image-2.5-flare' },
    'gpt-image-2.5-sunburst': { id: 'openai/gpt-image-2.5-sunburst' },
    'gpt-image-2': { id: 'openai/gpt-image-2' },
    // One id for both modes: quality `high` is the full model, `low` is Fast.
    'flux-3-1-image': { id: 'black-forest-labs/flux-3-1-image' },
    'flux-3-1-image-fast': { id: 'black-forest-labs/flux-3-1-image' },
    'flux-3-image-klein': { id: 'black-forest-labs/flux-3-image-klein' },
    'flux-3-image': { id: 'black-forest-labs/flux-3-image' },
    // Two hosts serve it and bill differently past the first megapixel, so this
    // stops at the size they agree on.
    'flux-2-klein-4b': {
        id: 'black-forest-labs/flux.2-klein-4b',
        image: { resolutions: ['1K'] },
    },
    'flux-2-max': { id: 'black-forest-labs/flux.2-max' },
    'flux-2-pro': { id: 'black-forest-labs/flux.2-pro' },
    'flux-2-flex': {
        id: 'black-forest-labs/flux.2-flex',
        image: { pricePerImage: fluxTwoFlexPrice(0.06) },
    },
    'seedream-5-5': { id: 'bytedance-seed/seedream-5-5' },
    'seedream-5-flash': { id: 'bytedance-seed/seedream-5-0-flash' },
    'seedream-5-pro': {
        id: 'bytedance-seed/seedream-5-0-pro',
        image: { pricePerImage: seedreamFiveProPrice(0) },
    },
    'seedream-5-lite': { id: 'bytedance-seed/seedream-5-0-lite' },
    'seedream-4-5': { id: 'bytedance-seed/seedream-4.5' },
    'qwen-image-2-1-turbo': {
        id: 'qwen/qwen-image-2.1-turbo',
        image: { pricePerImage: 0.0184 },
    },
    'qwen-image-2-1-pro': { id: 'qwen/qwen-image-2.1-pro', image: { pricePerImage: 0.046 } },
    'qwen-image-3': { id: 'qwen/qwen-image-3', image: { aspectRatios: QWEN_3_RATIOS } },
    'qwen-image-3-pro': { id: 'qwen/qwen-image-3-pro', image: { aspectRatios: QWEN_3_RATIOS } },
    'recraft-v4-1-flash-v2': { id: 'recraft/recraft-v4.1-flash-v2' },
    'recraft-v4-1-flash': { id: 'recraft/recraft-v4.1-flash' },
    'recraft-v4-1-pro': { id: 'recraft/recraft-v4.1-pro' },
    'recraft-v4-1': { id: 'recraft/recraft-v4.1' },
    'recraft-v3': { id: 'recraft/recraft-v3' },
    'minimax-h3-image': { id: 'minimax/minimax-h3-image' },
    'minimax-h3-image-highspeed': { id: 'minimax/minimax-h3-image-highspeed' },
    'grok-imagine-image-2': {
        id: 'x-ai/grok-imagine-image-2.0',
        // OpenRouter gets one request per image, so each one pays for the source images.
        image: { pricePerImage: (context) => grokImageTwoPrice({ ...context, outputs: 1 }) },
    },
    'muse-image-2': { id: 'meta/muse-image-2' },
    'mai-image-2-7': { id: 'microsoft/mai-image-2.7' },
    'mai-image-2-7-flash': { id: 'microsoft/mai-image-2.7-flash' },
    'riverflow-2-7-pro': { id: 'sourceful/riverflow-v2.7-pro' },

    'gemini-omni-flash': { id: 'google/gemini-omni-1.2-flash' },
    // The same two modes as FLUX 3.1 Image.
    'flux-3-1-video': { id: 'black-forest-labs/flux-3-1-video' },
    'flux-3-1-video-fast': { id: 'black-forest-labs/flux-3-1-video' },
    'flux-3-video': { id: 'black-forest-labs/flux-3-video' },
    'seedance-2-6': { id: 'bytedance/seedance-2.6' },
    'seedance-2-6-flash': {
        id: 'bytedance/seedance-2.6-flash',
        video: { resolutions: ['720p', '1080p'] },
    },
    'seedance-2-5-flash': { id: 'bytedance/seedance-2.5-flash' },
    'seedance-2-5': {
        id: 'bytedance/seedance-2.5',
        video: { resolutions: ['480p', '720p', '1080p'] },
    },
    'seedance-2-0-mini': { id: 'bytedance/seedance-2.0-mini' },
    'seedance-2-0-fast': { id: 'bytedance/seedance-2.0-fast' },
    'seedance-2-0': { id: 'bytedance/seedance-2.0' },
    happywan: { id: 'alibaba/happywan' },
    'happywan-prime': { id: 'alibaba/happywan-prime' },
    'wan-3': { id: 'alibaba/wan-3.0' },
    'wan-3-prime': { id: 'alibaba/wan-3.0-prime' },
    'gen-4-5': { id: 'runway/gen-4.5', video: { aspectRatios: ['16:9', '9:16'] } },
    'minimax-h3-max': {
        id: 'minimax/hailuo-3-max',
        // OpenRouter lists no charge for stills here, unlike MiniMax itself.
        video: { inputImagePrice: { free: 0, each: 0 } },
    },
    'minimax-h3': {
        id: 'minimax/hailuo-3',
        video: {
            resolutions: ['2K'],
            durations: { kind: 'range', min: 5, max: 15, step: 1 },
        },
    },
    'grok-imagine-video-1-5-lite': { id: 'x-ai/grok-imagine-video-1.5-lite' },
    'grok-imagine-video-1-5': { id: 'x-ai/grok-imagine-video-1.5' },
    'muse-video-2': { id: 'meta/muse-video-2' },
    'heygen-video-1': { id: 'heygen/heygen-video-1' },
    'mischief-2': { id: 'tbc/mischief-2' },
}

/** Ideogram draws 4.5 and 4.6 in any shape. Runway draws them in these. */
const RUNWAY_IDEOGRAM_SHAPES = {
    aspectRatios: ['1:1', '3:2', '2:3', '4:3', '3:4', '16:9', '9:16', '5:4', '4:5', '2:1', '1:2'],
    freeShape: false,
} as const satisfies Differs<ImageModel>

/** Runway reads these for every model it sells. Kling itself reads no WebP. */
const RUNWAY_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

const RUNWAY_FRAMES = { lastFrame: true, referenceImages: 0, types: RUNWAY_IMAGE_TYPES } as const

/**
 * Only what OpenRouter does not sell, because Runway asks more than the maker
 * for the rest. A credit is $0.01 and a run is rounded up to a whole one, so a
 * bill can be up to a cent above the estimate.
 */
export const RUNWAY_LISTINGS: Readonly<Record<string, Listing>> = {
    'kling-4-5-preview': { id: 'kling_4_5', video: { assets: RUNWAY_FRAMES } },
    'kling-4-0': {
        id: 'kling_4',
        video: {
            aspectRatios: ['16:9', '9:16', '1:1', '21:9'],
            assets: { ...RUNWAY_FRAMES, referenceImages: 8 },
        },
    },
    'kling-4-0-flash': {
        id: 'kling_4_flash',
        video: {
            aspectRatios: ['16:9', '9:16', '1:1', '21:9'],
            assets: { lastFrame: false, referenceImages: 9, types: RUNWAY_IMAGE_TYPES },
        },
    },
    // Runway has one id per resolution for both, and the integration picks it.
    // Kling 3.0 runs without sound, as on Kling's own key. Omni always has
    // sound and takes references only next to a first frame.
    'kling-3-0': {
        id: 'kling3.0_pro',
        video: {
            assets: RUNWAY_FRAMES,
            pricePerSecond: { '720p': 0.09, '1080p': 0.12, '4K': 0.43 },
        },
    },
    'kling-3-0-omni': {
        id: 'klingO3_pro',
        video: {
            assets: RUNWAY_FRAMES,
            pricePerSecond: { '720p': 0.13, '1080p': 0.17, '4K': 0.43 },
        },
    },
    'kling-2-5-turbo': {
        id: 'kling2.5_turbo_pro',
        video: { assets: RUNWAY_FRAMES, resolutions: ['1080p'], pricePerSecond: 0.12 },
    },
    'ideogram-v4-6': {
        id: 'ideogram_4_6',
        image: { ...RUNWAY_IDEOGRAM_SHAPES, resolutions: ['2K', '4K'] },
    },
    'ideogram-v4-5': {
        id: 'ideogram_4_5',
        image: {
            ...RUNWAY_IDEOGRAM_SHAPES,
            pricePerImage: 0.04,
            quality: {
                options: ['low', 'medium', 'high'],
                pricePerImage: { low: 0.04, medium: 0.08, high: 0.25 },
            },
        },
    },
    'ideogram-v4': {
        id: 'ideogram_4_0',
        image: {
            resolutions: ['2K'],
            pricePerImage: 0.04,
            quality: {
                options: ['low', 'medium', 'high'],
                pricePerImage: { low: 0.04, medium: 0.07, high: 0.11 },
            },
        },
    },
    'pixverse-v7': { id: 'pixverse_v7' },
}
