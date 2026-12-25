import { useCallback, useEffect, useRef, useState } from 'react'

import { useGeneration, type GenerationApi, type StartInput } from '../generate/generation-context'
import { useKeys } from '../keys/keys-context'
import { useNotifications } from '../notifications/notifications-context'
import type { Model } from './catalog'
import { runsFor } from './run-inputs'
import type { Composer } from './use-composer'

/**
 * How many runs may be in flight together. Runs are independent, so this is
 * not a technical limit. It is a backstop against a stuck Enter key, set high
 * enough that asking for ten at once is a thing you can simply do.
 */
const MAX_RUNS_IN_FLIGHT = 10

/** A model that needs a key, and what happens once there is one. */
interface Wanted {
    readonly model: Model
    readonly next: 'send' | 'choose'
}

interface KeyRequest {
    readonly title: string
    /** The last model asked for. It stays while the dialog closes, so its text does not jump. */
    readonly model: Model | undefined
    readonly open: boolean
    readonly setOpen: (open: boolean) => void
    /** Asks for a key that runs this model, and selects the model once it is there. */
    readonly unlock: (model: Model) => void
    /** A key that runs the model has been saved. */
    readonly answered: () => void
}

/** A run that was sent, and what will have come of it. */
export interface SentRun {
    readonly input: StartInput
    readonly result: ReturnType<GenerationApi['start']>
}

export interface Sending {
    /** Why pressing send would do nothing, or null when it would generate. */
    readonly blocker: string | null
    readonly send: () => void
    readonly keyRequest: KeyRequest
}

/**
 * The one question that can stand between a prompt and its run: a key. The
 * answer waits for the next render before it is acted on, because only then do
 * the offers and the settings know about the new key.
 */
function useWanted() {
    const [wanted, setWanted] = useState<Wanted | null>(null)
    const [open, setOpen] = useState(false)
    const [due, setDue] = useState<Wanted | null>(null)

    const ask = useCallback((model: Model, next: Wanted['next']) => {
        setWanted({ model, next })
        setOpen(true)
    }, [])

    const answered = useCallback(() => {
        setDue(wanted)
    }, [wanted])

    const settle = useCallback(() => {
        setDue(null)
    }, [])

    const title =
        wanted?.next === 'choose'
            ? `Connect a key for ${wanted.model.name}`
            : 'Connect a key to make this'

    return { title, model: wanted?.model, open, setOpen, ask, answered, due, settle }
}

/** Starting what the composer holds, on every model it goes to. */
function useStart(composer: Composer, onSent: ((runs: readonly SentRun[]) => void) | undefined) {
    const { assets, choices, offers, prompt, source } = composer
    const { start } = useGeneration()
    const { notify } = useNotifications()
    const preparing = useRef(false)

    return useCallback(async () => {
        if (preparing.current) {
            return
        }

        preparing.current = true

        try {
            const [first, ...others] = offers
            const runs = await runsFor([first.offer, ...others.map(({ offer }) => offer)], {
                prompt: prompt.trim(),
                settings: choices.settings,
                assets: assets.assets,
                source,
            })

            const sent = runs.map((input) => ({ input, result: start(input) }))

            choices.remember(
                prompt.trim(),
                runs.map(({ model }) => model.id),
            )
            onSent?.(sent)
        } catch (error: unknown) {
            notify(
                'Nothing was sent',
                error instanceof Error ? error.message : 'Could not read this image.',
            )
        } finally {
            preparing.current = false
        }
    }, [assets.assets, choices, notify, offers, onSent, prompt, source, start])
}

export function useSend(composer: Composer, onSent?: (runs: readonly SentRun[]) => void): Sending {
    const { choices, offers, prompt } = composer
    const { connectedProviders, ready } = useKeys()
    const { running } = useGeneration()
    const { ask, due, settle, ...request } = useWanted()
    const start = useStart(composer, onSent)

    const blocker =
        running + offers.length > MAX_RUNS_IN_FLIGHT
            ? `${MAX_RUNS_IN_FLIGHT} runs are already going. Wait for one to finish.`
            : null

    const send = useCallback(() => {
        // Nothing is asked for before the vault has answered.
        if (prompt.trim() === '' || blocker !== null || !ready) {
            return
        }

        const locked = offers.find(({ offer }) => !connectedProviders.has(offer.via))

        if (locked === undefined) {
            void start()
        } else {
            ask(locked.offer.model, 'send')
        }
    }, [ask, blocker, connectedProviders, offers, prompt, ready, start])

    useEffect(() => {
        if (due === null) {
            return
        }

        settle()

        if (due.next === 'send') {
            send()
        } else {
            choices.update({ modelId: due.model.id })
        }
    }, [choices, due, send, settle])

    const unlock = useCallback((wanted: Model) => ask(wanted, 'choose'), [ask])

    return { blocker, send, keyRequest: { ...request, unlock } }
}
