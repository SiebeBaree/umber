import { useCallback, useMemo, useState, type Dispatch, type SetStateAction } from 'react'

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

export function useComposer(source?: ComposerSource): Composer {
    const [prompt, setPrompt] = useState('')
    const [mode, setMode] = useState<GenerationMode>(source?.mode ?? 'image')
    const choices = useComposerSettings(mode, source)
    const assets = useComposerAssets(choices.model, source)
    const { model, update } = choices

    const files = useMemo(() => {
        const attached = assets.assets.map(({ file }) => file)

        return source === undefined ? attached : [source.file, ...attached]
    }, [assets.assets, source])
    const fits = useCallback(
        (candidate: Model) => files.length === 0 || takesPicture(candidate),
        [files.length],
    )
    const select = useCallback((modelId: string) => update({ modelId }), [update])
    const comparison = useComparison(mode, model.id, select, fits)
    const { offers, priceOf } = useOffers(choices, comparison.others, files)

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
