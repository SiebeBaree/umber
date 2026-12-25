import { useCallback, useMemo, useState } from 'react'

import { usePersistedState } from '../../../lib/persisted-state'
import { useKeys } from '../../keys/keys-context'
import { bestOffer, type GenerationMode, type Model, type Offer } from '../catalog'
import { takesPicture, type ComposerSource } from '../source'
import { nearestListed, nearestRatio } from './nearest-shape'
import { defaultModeSettings, modelFor, reconcileToModel } from './reconcile'
import {
    composerSettingsSchema,
    COMPOSER_SETTINGS_KEY,
    type ComposerSettings,
    type ModeSettings,
} from './schema'

/** How many sent-to models are worth remembering. */
const RECENT_MODELS = 6

const FRESH: ComposerSettings = {
    image: defaultModeSettings('image'),
    video: defaultModeSettings('video'),
    starredModelIds: [],
    recentModelIds: [],
    lastPrompt: '',
}

export interface ComposerSettingsApi {
    /** Already reconciled against `model`, so it is always safe to send. */
    readonly settings: ModeSettings
    /** How the selected model is bought: the best key connected, or its first seller without one. */
    readonly offer: Offer
    /** The offer's model, with that seller's sizes, limits and price. */
    readonly model: Model
    readonly starred: ReadonlySet<string>
    readonly recent: readonly string[]
    readonly lastPrompt: string
    /** Changes any of it, the model included. */
    readonly update: (patch: Partial<ModeSettings>) => void
    readonly toggleStar: (modelId: string) => void
    /** Notes what was just sent, and to which models. */
    readonly remember: (prompt: string, modelIds: readonly string[]) => void
}

/** Create's choices, with what made the source in its own mode. The other mode only takes over its shape. */
function fromSource(stored: ComposerSettings, { mode, settings }: ComposerSource) {
    const { aspectRatio } = settings
    const shape = aspectRatio === undefined ? {} : { aspectRatio }

    return {
        image: { ...stored.image, ...(mode === 'image' ? settings : shape) },
        video: { ...stored.video, ...(mode === 'video' ? settings : shape) },
    }
}

/**
 * The choices themselves. Create's are remembered between launches. A composer
 * with a source starts from what made that picture, and what is changed there
 * is about that picture only.
 */
function useChoices(source: ComposerSource | undefined) {
    const [stored, store] = usePersistedState(COMPOSER_SETTINGS_KEY, composerSettingsSchema, FRESH)
    const [own, setOwn] = useState(() => (source === undefined ? null : fromSource(stored, source)))

    const choose = useCallback(
        (mode: GenerationMode, next: ModeSettings) => {
            if (own === null) {
                store((current) => ({ ...current, [mode]: next }))
            } else {
                setOwn({ ...own, [mode]: next })
            }
        },
        [own, store],
    )

    return { stored, store, chosen: own ?? stored, choose }
}

type Store = ReturnType<typeof useChoices>['store']

/**
 * The lists kept beside the choices: pinned models, recent ones and the last
 * prompt. Every composer shares them.
 */
function useMemory({ starredModelIds }: ComposerSettings, store: Store) {
    const starred = useMemo(() => new Set(starredModelIds), [starredModelIds])

    const toggleStar = useCallback(
        (modelId: string) => {
            store((current) => ({
                ...current,
                starredModelIds: current.starredModelIds.includes(modelId)
                    ? current.starredModelIds.filter((id) => id !== modelId)
                    : [...current.starredModelIds, modelId],
            }))
        },
        [store],
    )

    const remember = useCallback(
        (prompt: string, modelIds: readonly string[]) => {
            store(({ recentModelIds, ...current }) => ({
                ...current,
                lastPrompt: prompt,
                recentModelIds: [...new Set([...modelIds, ...recentModelIds])].slice(
                    0,
                    RECENT_MODELS,
                ),
            }))
        },
        [store],
    )

    return { starred, toggleStar, remember }
}

/**
 * Settings as this model takes them. Beside a source, a shape the model does not
 * list gives way to the nearest it does, because the model's own first shape,
 * which is what Create falls back on, can be far off. A model that makes any
 * shape takes the exact one from the picture.
 */
function settled(settings: ModeSettings, model: Model, source: ComposerSource | undefined) {
    if (source === undefined || settings.aspectRatio === 'first-image') {
        return reconcileToModel(settings, model)
    }

    const nearest = nearestRatio(settings.aspectRatio, model)
    const aspectRatio = model.aspectRatios.includes(nearest) ? nearest : 'first-image'

    return reconcileToModel({ ...settings, aspectRatio }, model)
}

/**
 * Create's choices after a change. A picture that is made again can bring a
 * shape its model does not list, and starts on the nearest one it does. A
 * switch to another model goes to that model's own first shape instead.
 */
function changed(settings: ModeSettings, patch: Partial<ModeSettings>, model: Model) {
    const asked = patch.aspectRatio
    const shape =
        asked === undefined || asked === 'first-image'
            ? {}
            : { aspectRatio: nearestListed(asked, model) }

    return reconcileToModel({ ...settings, ...patch, ...shape }, model)
}

/**
 * The composer's choices for one mode.
 *
 * Everything is reconciled against the selected model on the way out, so a
 * value that a newly chosen model cannot honour is corrected before any
 * component sees it, not after a request fails.
 */
export function useComposerSettings(
    mode: GenerationMode,
    source?: ComposerSource,
): ComposerSettingsApi {
    const { choose, chosen, store, stored } = useChoices(source)
    const { connectedProviders } = useKeys()
    const fits = source === undefined ? undefined : takesPicture

    const base = modelFor(mode, chosen[mode].modelId, connectedProviders, fits)
    const offer = useMemo(() => bestOffer(base, connectedProviders), [base, connectedProviders])
    const { model } = offer
    const settings = useMemo(
        () => settled(chosen[mode], model, source),
        [chosen, mode, model, source],
    )

    const update = useCallback(
        (patch: Partial<ModeSettings>) => {
            const wanted = modelFor(
                mode,
                patch.modelId ?? settings.modelId,
                connectedProviders,
                fits,
            )
            const kept = changed(settings, patch, bestOffer(wanted, connectedProviders).model)
            // The shape of a source is not forgotten on the way through a model without it.
            const shape = patch.aspectRatio ?? chosen[mode].aspectRatio

            choose(mode, source === undefined ? kept : { ...kept, aspectRatio: shape })
        },
        [choose, chosen, connectedProviders, fits, mode, settings, source],
    )

    return {
        settings,
        offer,
        model,
        recent: stored.recentModelIds,
        lastPrompt: stored.lastPrompt,
        update,
        ...useMemory(stored, store),
    }
}
