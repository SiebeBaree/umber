import { useState, type ReactNode } from 'react'

import { requiredContext } from '../../lib/required-context'
import { useWhen } from '../../lib/use-when'
import type { Model } from '../create/catalog'
import { useWhere } from '../navigation/where'
import { keysThatRun } from './key-owner'
import type { KeyProvider } from './key-providers'
import { useKeys } from './keys-context'
import { sellersOf } from './sellers'

/** The one question that can stand between a prompt and its picture. */
export interface Ask {
    /** Everyone whose key would do. */
    readonly sellers: readonly KeyProvider[]
    /** Why a key is needed, in a sentence. */
    readonly lead: string
    /** What was about to happen, and does as soon as there is a key. */
    readonly goOn: () => void
}

interface KeyAskApi {
    readonly asked: Ask | null
    readonly ask: (ask: Ask) => void
    readonly cancel: () => void
}

const [KeyAskContext, useKeyAsk] = requiredContext<KeyAskApi>('the question for a key')

export { useKeyAsk }

/**
 * Asks for a key in the bar, at the moment someone needs one and not before. The
 * question belongs to the page it was asked on, so going elsewhere is an answer
 * too. A key can also come in some other way, and that counts just the same.
 */
export function KeyAskProvider({ children }: { readonly children: ReactNode }) {
    const { connectedProviders } = useKeys()
    const where = useWhere()
    const [open, setOpen] = useState<{ readonly ask: Ask; readonly at: typeof where } | null>(null)
    const asked = open?.at === where ? open.ask : null
    const isAnswered = asked?.sellers.some(({ id }) => connectedProviders.has(id)) === true

    // An effect of this component runs after those inside it, so by now
    // everything below knows about the new key.
    useWhen(isAnswered && asked, ({ goOn }) => {
        setOpen(null)
        goOn()
    })

    const api = {
        asked,
        ask: (ask: Ask) => setOpen({ ask, at: where }),
        cancel: () => setOpen(null),
    }

    return <KeyAskContext value={api}>{children}</KeyAskContext>
}

/** Asks for a key that runs a model, and goes on with what was wanted once there is one. */
export function useAskForModel() {
    const { ask } = useKeyAsk()

    return (model: Model, goOn: () => void) =>
        ask({
            sellers: sellersOf([model]),
            lead: `${model.name} runs on ${keysThatRun(model)}.`,
            goOn,
        })
}
