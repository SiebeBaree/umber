import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { offerFor, offersOf, type ImageModel } from '../create/catalog'
import { useKeys } from '../keys/keys-context'
import { AddProviderDialog } from '../settings/add-provider-dialog'
import { KEY_PROVIDERS, type NewConnection } from '../settings/key-providers'

export interface KeyGate {
    /**
     * Runs `action` when a connected key sells the model. Without one it asks
     * for a key first and runs `action` as soon as that key is in.
     */
    readonly withKey: (action: () => void) => void
    /** The dialog that asks. Render it once, anywhere. */
    readonly dialog: ReactNode
}

/** Holds on to what was asked for while the dialog is open, and does it if a key came out of it. */
function useAfterConnecting(connected: boolean) {
    const [open, setOpen] = useState(false)
    const waiting = useRef<(() => void) | null>(null)

    const ask = useCallback((action: () => void) => {
        waiting.current = action
        setOpen(true)
    }, [])

    // Closed without a key, it is forgotten, so a key added in Settings later
    // starts nothing.
    useEffect(() => {
        if (open) {
            return
        }

        const action = waiting.current
        waiting.current = null

        if (connected) {
            action?.()
        }
    }, [connected, open])

    return { ask, open, setOpen }
}

/**
 * Nobody needs a key to plan a set or to write a brief, so Templates asks for
 * one at the moment of the first run and not before.
 */
export function useKeyGate(model: ImageModel): KeyGate {
    const { connect: storeKey, connectedProviders } = useKeys()
    const connected = offerFor(model, connectedProviders) !== undefined
    const { ask, open, setOpen } = useAfterConnecting(connected)

    const withKey = useCallback(
        (action: () => void) => {
            if (connected) {
                action()
            } else {
                ask(action)
            }
        },
        [ask, connected],
    )

    const connect = useCallback(
        ({ credentials, providerId }: NewConnection) => storeKey(providerId, credentials),
        [storeKey],
    )

    const connectedIds = useMemo(
        () => new Set(KEY_PROVIDERS.map(({ id }) => id).filter((id) => connectedProviders.has(id))),
        [connectedProviders],
    )

    return {
        withKey,
        dialog: (
            <AddProviderDialog
                connected={connectedIds}
                onConnect={connect}
                onOpenChange={setOpen}
                open={open}
                provider={offersOf(model)[0]?.via}
            />
        ),
    }
}
