import { useRef, useState } from 'react'

import { useWhen } from '../../lib/use-when'
import { useGeneration } from '../generate/generation-context'
import { useAskForModel, useKeyAsk } from '../keys/key-ask-context'
import { looksLikeKey } from '../keys/key-words'
import { useKeys } from '../keys/keys-context'
import { sellersOf } from '../keys/sellers'
import { useGo } from '../navigation/where'
import { PASSING_MS, useNotifications, type Notice } from '../notifications/notifications-context'
import { MODELS_BY_MODE, type Model } from './catalog'
import { formatCost, spelled } from './pricing'
import { runsFor } from './run-inputs'
import type { Composer } from './use-composer'
import type { PricedOffers } from './use-offers'

/**
 * How many runs may be in flight together. Runs are independent, so this is
 * not a technical limit. It is a backstop, set high enough that asking for ten
 * at once is a thing you can simply do.
 */
const MAX_RUNS_IN_FLIGHT = 10

/** What one send costs in all. Null when one of the makers does not say beforehand. */
export function totalOf(offers: PricedOffers): number | null {
    return offers.reduce<number | null>(
        (sum, { cost }) => (sum === null || cost === null ? null : sum + cost),
        0,
    )
}

/** What the composer holds, as a run for each of its models. */
async function prepared({ choices, draft, offers, source }: Composer) {
    return runsFor(
        offers.map(({ offer }) => offer),
        {
            prompt: draft.words.trim(),
            settings: choices.settings,
            assets: draft.pictures,
            source: source && { ...source, file: await source.open() },
        },
    )
}

/** Waits until it was called so many times, and only then does something. */
function onTheLast<Result>(count: number, act: () => Result) {
    let left = count

    return () => {
        left -= 1

        return left === 0 ? act() : undefined
    }
}

/** What the page around a composer does with a send. */
interface SendEffects {
    /** `from` had the focus when it was sent. Large pictures take a moment, and by then something else can have it. */
    readonly onSent: (run: string, from: Element | null) => void
    /** Not one of its models made anything. Returns what the notice about it offers. */
    readonly onNothing: (run: string) => Notice['action']
}

/** Starts what the composer holds, on every model it goes to. */
function useStart(composer: Composer, { onNothing, onSent }: SendEffects) {
    const { forgetFailures, start } = useGeneration()
    const { notify } = useNotifications()
    const preparing = useRef(false)

    const begin = async () => {
        const { activeElement } = document
        const { runId, runs } = await prepared(composer)
        const onFailed = onTheLast(runs.length, () => onNothing(runId))

        forgetFailures()

        for (const run of runs) {
            void start(run, onFailed)
        }

        composer.choices.remember(
            composer.draft.words.trim(),
            runs.map(({ model }) => model.id),
        )
        onSent(runId, activeElement)
    }

    return () => {
        if (preparing.current) {
            return
        }

        preparing.current = true
        void begin()
            .catch((error: unknown) => {
                notify({
                    title: 'Nothing was sent',
                    body:
                        error instanceof Error
                            ? error.message
                            : 'Umber could not read one of the pictures.',
                })
            })
            .finally(() => {
                preparing.current = false
            })
    }
}

/** What someone was told that pressing send comes to. */
interface Told {
    readonly model: string
    readonly total: number | null
}

/**
 * Whether that still goes. A new key can move the composer to another model or
 * another seller, and nobody pays more than they said yes to.
 */
function holds(told: Told, now: Told): boolean {
    return told.total === null
        ? now.model === told.model
        : now.total !== null && now.total <= told.total
}

/**
 * Asks for a key: any that makes this kind of thing, because the composer moves
 * to a model it runs. For a comparison it has to be one that runs the very model
 * that is missing.
 */
function useAsk({ draft, offers, takesAttached }: Composer) {
    const { ask } = useKeyAsk()
    const askForModel = useAskForModel()

    return (missing: Model, { total }: Told, goOn: () => void) => {
        if (offers.length > 1) {
            askForModel(missing, goOn)

            return
        }

        const price =
            total === null ? 'for what you make' : `${spelled(formatCost(total))} for this`

        ask({
            sellers: sellersOf(MODELS_BY_MODE[draft.mode].filter((model) => takesAttached(model))),
            lead: `Umber runs on your own key. You pay the maker directly, ${price}.`,
            goOn,
        })
    }
}

export interface Sending {
    /** Why pressing send would do nothing, or null when it would generate. */
    readonly blocker: string | null
    readonly send: () => void
}

/** Sending, or calling off what was sent. */
export interface Sendable extends Sending {
    /** Set while the bar has nothing new in it and what it was sent for is still being made. */
    readonly stop: (() => void) | undefined
}

/** What someone hears when nothing is sent, or not yet. */
function useSayWhyNot() {
    const { notify } = useNotifications()
    const go = useGo()
    const say = (notice: Notice) => notify({ ...notice, lifetime: PASSING_MS })

    return {
        isBusy: (blocker: string) => say({ title: blocker }),
        /** A maker would take it for a prompt and bill it. */
        isKey: () =>
            say({
                title: 'That looks like a key',
                body: 'Umber did not send it. Paste it in Settings instead.',
                action: {
                    label: 'Open Settings',
                    run: () => go.to({ page: 'settings', tab: 'keys' }),
                },
            }),
        isOther: ({ model, total }: Told) =>
            say({
                title: `Your key runs ${model}`,
                body: `${total === null ? '' : 'The price is in the bar. '}Press Enter to go on.`,
            }),
    }
}

/** Sending what the composer holds. Without a key it asks for one first. */
export function useSend(composer: Composer, effects: SendEffects): Sending {
    const { draft, offers } = composer
    const { connectedProviders, ready } = useKeys()
    const { running } = useGeneration()
    const sayWhyNot = useSayWhyNot()
    const ask = useAsk(composer)
    const start = useStart(composer, effects)
    const [toldBefore, setToldBefore] = useState<Told | null>(null)
    const now: Told = { model: offers[0].offer.model.name, total: totalOf(offers) }

    const blocker =
        running + offers.length > MAX_RUNS_IN_FLIGHT
            ? `Umber makes ${MAX_RUNS_IN_FLIGHT} things at once at most. Wait for one to finish.`
            : null

    const send = () => {
        const words = draft.words.trim()

        // Nothing is asked for before the vault has answered.
        if (words === '' || !ready) {
            return
        }

        const locked = offers.find((each) => !connectedProviders.has(each.offer.via))

        if (looksLikeKey(words)) {
            sayWhyNot.isKey()
        } else if (blocker !== null) {
            sayWhyNot.isBusy(blocker)
        } else if (locked === undefined) {
            start()
        } else {
            ask(locked.offer.model, now, () => setToldBefore(now))
        }
    }

    // There is a key now. By this render the composer knows what it runs.
    useWhen(toldBefore, (told) => {
        setToldBefore(null)

        if (holds(told, now)) {
            send()
        } else {
            sayWhyNot.isOther(now)
        }
    })

    return { blocker, send }
}
