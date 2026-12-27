import { IMAGE_MODELS, type MakerId, VIDEO_MODELS } from '@umber/ui/catalog'

/*
 * The labs and models the site lists, derived from the app's own catalog
 * (@umber/ui/catalog), so counts and lists always match what the app offers.
 * Lab names and their order on the page live here.
 */

export const LABS = {
    google: 'Google',
    openai: 'OpenAI',
    blackForestLabs: 'Black Forest Labs',
    bytedance: 'ByteDance',
    kuaishou: 'Kling',
    alibaba: 'Alibaba',
    runway: 'Runway',
    ideogram: 'Ideogram',
    recraft: 'Recraft',
    xai: 'xAI',
    minimax: 'MiniMax',
    imagineart: 'ImagineArt',
    higgsfield: 'Higgsfield',
    meta: 'Meta',
    microsoft: 'Microsoft',
    pixverse: 'PixVerse',
    heygen: 'HeyGen',
    sourceful: 'Sourceful',
    tbc: 'TBC',
} as const satisfies Record<MakerId, string>

export type LabId = MakerId

export const MODELS = [...IMAGE_MODELS, ...VIDEO_MODELS].map((model) => ({
    name: model.name,
    lab: model.provider,
    kind: model.kind,
}))

/** The labs with a model in the app, in the order the page lists them. */
export const LAB_IDS = (Object.keys(LABS) as LabId[]).filter((lab) =>
    MODELS.some((model) => model.lab === lab),
)

export type ModelName = string

/** How many models, and from how many labs, the app offers of one kind. */
export function countOf(kind: 'image' | 'video') {
    const models = MODELS.filter((m) => m.kind === kind)
    return {
        models: models.length,
        labs: new Set(models.map((m) => m.lab)).size,
    }
}
