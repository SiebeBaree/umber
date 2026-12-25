import { useKeys } from '../../keys/keys-context'
import { bestOffer, type Model, type Offer } from '../catalog'
import { takesPicture } from '../source'
import type { Draft } from '../use-drafts'
import { nearestListed, nearestRatio } from './nearest-shape'
import { modelFor, reconcileToModel } from './reconcile'
import type { ModeSettings, StoredSettings } from './schema'
import { useStoredSettings } from './use-stored-settings'

/** How many sent-to models are worth remembering. */
const RECENT_MODELS = 6

export interface ComposerSettingsApi {
    /** Already reconciled against `model`, so it is always safe to send. */
    readonly settings: ModeSettings
    /** How the selected model is bought: the best key connected, or its first seller without one. */
    readonly offer: Offer
    /** The offer's model, with that seller's sizes, limits and price. */
    readonly model: Model
    /** The models something was sent to last, the latest first. */
    readonly recent: readonly string[]
    readonly lastPrompt: string
    /** Changes any of it, the model included. */
    readonly update: (patch: Partial<ModeSettings>) => void
    /** Notes what was just sent, and to which models. */
    readonly remember: (prompt: string, modelIds: readonly string[]) => void
}

/**
 * Settings as this model takes them. A shape that it does not list gives way to
 * the nearest one it does. When there is a picture to change, a model that makes
 * any shape takes the exact one from that picture.
 */
function settled(settings: StoredSettings, model: Model, hasSource: boolean): ModeSettings {
    const { aspectRatio: asked } = settings

    if (asked === 'first-image') {
        return reconcileToModel(settings, model)
    }

    const nearest = hasSource ? nearestRatio(asked, model) : nearestListed(asked, model)
    const aspectRatio = model.aspectRatios.includes(nearest) ? nearest : 'first-image'

    return reconcileToModel({ ...settings, aspectRatio }, model)
}

/** What was sent to last, with the latest in front. */
function withLatest(modelIds: readonly string[], before: readonly string[]): string[] {
    return [...new Set([...modelIds, ...before])].slice(0, RECENT_MODELS)
}

/**
 * The model of a draft and its settings.
 *
 * Everything is reconciled against the selected model on the way out, so a
 * value that a newly chosen model cannot honour is corrected before any
 * component sees it, not after a request fails.
 *
 * What is chosen on New or on the page of a run is remembered for the next time.
 * What is chosen for one picture is about that picture only.
 */
export function useComposerSettings(
    { change, choices, mode }: Draft,
    hasSource: boolean,
): ComposerSettingsApi {
    const [stored, store] = useStoredSettings()
    const { connectedProviders } = useKeys()
    const chosen = choices[mode]
    const offerOf = (modelId: string) =>
        bestOffer(
            modelFor(mode, modelId, connectedProviders, hasSource ? takesPicture : undefined),
            connectedProviders,
        )
    const offer = offerOf(chosen.modelId)
    const settings = settled(chosen, offer.model, hasSource)

    const update = (patch: Partial<ModeSettings>) => {
        const { model } = offerOf(patch.modelId ?? settings.modelId)
        const kept = settled({ ...settings, ...patch }, model, hasSource)
        // The shape of a source is not forgotten on the way through a model without it.
        const shape = hasSource ? (patch.aspectRatio ?? chosen.aspectRatio) : kept.aspectRatio
        const next = { ...choices, [mode]: { ...kept, aspectRatio: shape } }

        change({ choices: next })

        if (!hasSource) {
            store((current) => ({ ...current, ...next }))
        }
    }

    const remember = (prompt: string, modelIds: readonly string[]) => {
        store((current) => ({
            ...current,
            ...(hasSource ? {} : choices),
            lastPrompt: prompt,
            recentModelIds: withLatest(modelIds, current.recentModelIds),
        }))
    }

    return {
        settings,
        offer,
        model: offer.model,
        recent: stored.recentModelIds,
        lastPrompt: stored.lastPrompt,
        update,
        remember,
    }
}
