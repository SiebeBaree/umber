import { useCallback, useState, type Dispatch, type SetStateAction } from 'react'

import { useShortcut, type Shortcut } from '../../lib/use-shortcut'
import type { GenerationMode, Model, Offer } from './catalog'
import { useComparison, type Comparison } from './comparison'
import { useComposerSettings, type ComposerSettingsApi } from './settings/use-composer-settings'
import { takesPicture, type ComposerSource } from './source'
import { useComposerAssets, type ComposerAssets } from './use-composer-assets'
import { useOffers, type PricedOffers } from './use-offers'

/**
 * Everything chosen for the next run: the mode, the model and its settings,
 * the files, and the models it is compared with. Sending it is `useSend`.
 */
export interface Composer {
    readonly mode: GenerationMode
    readonly setMode: (mode: GenerationMode) => void
    readonly prompt: string
    readonly setPrompt: Dispatch<SetStateAction<string>>
    readonly choices: ComposerSettingsApi
    readonly assets: ComposerAssets
    readonly comparison: Comparison
    readonly source: ComposerSource | undefined
    /** Everyone the next send goes to, the selected model first. */
    readonly offers: PricedOffers
    /** What one picture or clip costs with some other offer. */
    readonly priceOf: (offer: Offer) => number | null
    /** Whether a model can work with the pictures that go along. */
    readonly fits: (model: Model) => boolean
}

/** Toggles the mode. Fires mid-prompt, which is where the wish usually lands. */
const SWITCH_MODE: Shortcut = { key: 'm', meta: true, shift: true, whileTyping: true }

function useMode() {
    const [mode, setMode] = useState<GenerationMode>('image')

    // Cmd+Shift+M flips image and video, exactly like the toolbar control.
    useShortcut(SWITCH_MODE, () => {
        setMode((current) => (current === 'image' ? 'video' : 'image'))
    })

    return { mode, setMode }
}

export function useComposer(source?: ComposerSource): Composer {
    const [prompt, setPrompt] = useState('')
    const { mode, setMode } = useMode()
    const choices = useComposerSettings(mode, source)
    const assets = useComposerAssets(choices.model, source)
    const { model, update } = choices

    const pictures = assets.assets.length + (source === undefined ? 0 : 1)
    const fits = useCallback(
        (candidate: Model) => pictures === 0 || takesPicture(candidate),
        [pictures],
    )
    const select = useCallback((modelId: string) => update({ modelId }), [update])
    const comparison = useComparison(mode, model.id, select, fits)
    const { offers, priceOf } = useOffers(choices, comparison.others, pictures)

    return {
        mode,
        setMode,
        prompt,
        setPrompt,
        choices,
        assets,
        comparison,
        source,
        offers,
        priceOf,
        fits,
    }
}
