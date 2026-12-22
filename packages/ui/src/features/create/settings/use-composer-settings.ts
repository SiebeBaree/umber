import { useCallback, useMemo, useState } from 'react'

import { usePersistedState } from '../../../lib/persisted-state'
import { useKeys } from '../../keys/keys-context'
import { bestOffer, type GenerationMode, type Model, type Offer } from '../catalog'
import { takesPicture, type ComposerSource } from '../source'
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
                store({ ...stored, [mode]: next })
            } else {
                setOwn({ ...own, [mode]: next })
            }
        },
        [own, store, stored],
    )

    return { stored, store, chosen: own ?? stored, choose }
}

/** The lists kept beside the choices: pinned models, recent ones and the last prompt. */
function useMemory(stored: ComposerSettings, store: (next: ComposerSettings) => void) {
    const starred = useMemo(() => new Set(stored.starredModelIds), [stored.starredModelIds])

    const toggleStar = useCallback(
        (modelId: string) => {
            const next = stored.starredModelIds.includes(modelId)
                ? stored.starredModelIds.filter((id) => id !== modelId)
                : [...stored.starredModelIds, modelId]

            store({ ...stored, starredModelIds: next })
        },
        [store, stored],
    )

    const remember = useCallback(
        (prompt: string, modelIds: readonly string[]) => {
            const recentModelIds = [...new Set([...modelIds, ...stored.recentModelIds])]

            store({
                ...stored,
                lastPrompt: prompt,
                recentModelIds: recentModelIds.slice(0, RECENT_MODELS),
            })
        },
        [store, stored],
    )

    return { starred, toggleStar, remember }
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
    const settings = useMemo(() => reconcileToModel(chosen[mode], model), [chosen, mode, model])

    const update = useCallback(
        (patch: Partial<ModeSettings>) => {
            const next = { ...settings, ...patch }
            const wanted = modelFor(mode, next.modelId, connectedProviders, fits)

            choose(mode, reconcileToModel(next, bestOffer(wanted, connectedProviders).model))
        },
        [choose, connectedProviders, fits, mode, settings],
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
