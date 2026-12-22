import { useMemo } from 'react'

import { offersOf, type Model } from '../create/catalog'
import type { ModeSettings } from '../create/settings/schema'
import { useKeys } from '../keys/keys-context'
import { creditSentence } from './credit'
import { keysThatRun } from './key-owner'
import { findKeyProvider, KEY_PROVIDERS } from './key-providers'

/** What a key is asked for. */
export interface KeyNeed {
    /** The model the key is for. Without one any key will do. */
    readonly model?: Model | undefined
    /** What is about to be made, for saying how far some credit goes. */
    readonly settings?: ModeSettings | undefined
}

/** Whose key would do, which of those are still missing, and what to say about it. */
export function useSellers({ model, settings }: KeyNeed) {
    const { connectedProviders } = useKeys()

    return useMemo(() => {
        const sellers =
            model === undefined
                ? KEY_PROVIDERS
                : offersOf(model).map(({ via }) => findKeyProvider(via))
        const missing = sellers.filter(({ id }) => !connectedProviders.has(id))
        const openRouter = missing.some(({ id }) => id === 'openrouter')
        const runsOn =
            model === undefined
                ? 'A key runs the models of the company it is from.'
                : `${model.name} runs on ${keysThatRun(model)}.`

        return {
            sellers,
            openRouter,
            makers: missing.filter(({ id }) => id !== 'openrouter'),
            sentence: openRouter ? creditSentence(model, settings) : runsOn,
        }
    }, [connectedProviders, model, settings])
}
