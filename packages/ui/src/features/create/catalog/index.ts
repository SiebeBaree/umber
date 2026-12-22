import { IMAGE_MODELS as LISTED_IMAGE_MODELS } from './image-models'
import type { Company, CompanyId, ImageModel, MakerId, Model, VideoModel } from './types'
import { VIDEO_MODELS as LISTED_VIDEO_MODELS } from './video-models'

export * from './types'
export * from './output-size'
export * from './offers'

export const PROVIDERS: Readonly<Record<CompanyId, Company>> = {
    openrouter: { id: 'openrouter', name: 'OpenRouter' },
    google: { id: 'google', name: 'Google' },
    openai: { id: 'openai', name: 'OpenAI' },
    blackForestLabs: { id: 'blackForestLabs', name: 'Black Forest Labs' },
    bytedance: { id: 'bytedance', name: 'ByteDance' },
    // Kuaishou owns Kling, but nobody buys a key from Kuaishou — the console,
    // the docs and the models all say Kling, so that is the name shown. The id
    // stays as it is: it keys the vault, and renaming it would strand any key
    // already stored under it.
    kuaishou: { id: 'kuaishou', name: 'Kling' },
    alibaba: { id: 'alibaba', name: 'Alibaba' },
    runway: { id: 'runway', name: 'Runway' },
    ideogram: { id: 'ideogram', name: 'Ideogram' },
    recraft: { id: 'recraft', name: 'Recraft' },
    minimax: { id: 'minimax', name: 'MiniMax' },
    xai: { id: 'xai', name: 'xAI' },
    reve: { id: 'reve', name: 'Reve' },
    imagineart: { id: 'imagineart', name: 'ImagineArt' },
    meta: { id: 'meta', name: 'Meta' },
    microsoft: { id: 'microsoft', name: 'Microsoft' },
    pixverse: { id: 'pixverse', name: 'PixVerse' },
    heygen: { id: 'heygen', name: 'HeyGen' },
}

/**
 * The models their maker still runs on `today`, an ISO date. A retired model
 * leaves the app by itself, without a release. Creations made with it carry its
 * name and stay as they are.
 */
export function runningOn<M extends Model>(models: readonly M[], today: string): readonly M[] {
    return models.filter(({ retirement }) => retirement === undefined || today <= retirement.on)
}

const TODAY = new Date().toISOString().slice(0, 10)

export const IMAGE_MODELS = runningOn(LISTED_IMAGE_MODELS, TODAY)
export const VIDEO_MODELS = runningOn(LISTED_VIDEO_MODELS, TODAY)

export const MODELS_BY_MODE = {
    image: IMAGE_MODELS,
    video: VIDEO_MODELS,
} as const satisfies Readonly<Record<string, readonly Model[]>>

export type GenerationMode = keyof typeof MODELS_BY_MODE

export const GENERATION_MODES = ['image', 'video'] as const satisfies readonly GenerationMode[]

/** Narrowing helpers, so callers never cast between the two model shapes. */
export function isImageModel(model: Model): model is ImageModel {
    return model.kind === 'image'
}

export function isVideoModel(model: Model): model is VideoModel {
    return model.kind === 'video'
}

export function findModel(mode: GenerationMode, id: string): Model | undefined {
    return MODELS_BY_MODE[mode].find((model) => model.id === id)
}

/**
 * Four models per mode worth trying first, chosen on quality for the price from
 * blind-vote rankings, one per job. The first is the mode's default, so it runs
 * on a common key and takes a start image.
 */
export const PICKS: Readonly<
    Record<GenerationMode, { readonly checkedOn: string; readonly ids: readonly string[] }>
> = {
    image: {
        checkedOn: '2026-12-22',
        ids: ['nano-banana-3', 'gpt-image-2.6-sunburst', 'mai-image-2-7', 'muse-image-2'],
    },
    video: {
        checkedOn: '2026-12-22',
        ids: ['gemini-omni-flash', 'muse-video-2', 'pixverse-v7', 'heygen-video-1'],
    },
}

/** The model a mode starts on: its first pick, or the newest once that has retired. */
export function defaultModel(mode: GenerationMode): Model {
    const [firstPick = ''] = PICKS[mode].ids

    return findModel(mode, firstPick) ?? newestModel(mode)
}

/**
 * The catalogs are non-empty by construction, which the tuple destructuring
 * below asserts — a mode with no models is a programming error, not a state the
 * UI should try to render around.
 */
function newestModel(mode: GenerationMode): Model {
    const [first, ...rest] = MODELS_BY_MODE[mode]

    if (first === undefined) {
        throw new Error(`Umber has no ${mode} models configured`)
    }

    return rest.reduce(
        (newest, model) => (model.releasedOn > newest.releasedOn ? model : newest),
        first,
    )
}

export interface ModelGroup {
    readonly provider: Company
    readonly models: readonly Model[]
}

/**
 * The catalog as the picker shows it: one group per vendor, ordered by how
 * recently each shipped anything, with that vendor's own models newest-first —
 * so whatever is current is always nearest the top.
 *
 * Pinning does not remove a model from here. A pinned model is *copied* to the
 * top of the list, not moved, so the vendor's line-up always reads complete and
 * a model never seems to vanish because you starred it.
 */
export function groupModels(mode: GenerationMode): readonly ModelGroup[] {
    const byProvider = new Map<MakerId, Model[]>()

    for (const model of MODELS_BY_MODE[mode]) {
        const existing = byProvider.get(model.provider)
        if (existing === undefined) {
            byProvider.set(model.provider, [model])
        } else {
            existing.push(model)
        }
    }

    const groups = [...byProvider.entries()]
        .map(([provider, models]) => ({
            provider: PROVIDERS[provider],
            models: models.toSorted((a, b) => b.releasedOn.localeCompare(a.releasedOn)),
        }))
        .toSorted((a, b) => newestRelease(b.models).localeCompare(newestRelease(a.models)))

    return groups
}

function newestRelease(models: readonly Model[]): string {
    return models.reduce(
        (newest, model) => (model.releasedOn > newest ? model.releasedOn : newest),
        '',
    )
}

/** The starred models, newest first, for the pinned group above the vendors. */
export function starredModels(
    mode: GenerationMode,
    starred: ReadonlySet<string>,
): readonly Model[] {
    return MODELS_BY_MODE[mode]
        .filter((model) => starred.has(model.id))
        .toSorted((a, b) => b.releasedOn.localeCompare(a.releasedOn))
}
