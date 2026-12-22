import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

import { offerFor, type ImageModel } from '../create/catalog'
import { useKeys } from '../keys/keys-context'
import { ConnectDialog } from '../settings/connect-dialog'

interface KeyGate {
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
 * one at the moment of the first run and not before. The viewer's tools do too.
 */
export function useKeyGate(model: ImageModel): KeyGate {
    const { connectedProviders } = useKeys()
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

    return {
        withKey,
        dialog: (
            <ConnectDialog
                model={model}
                onOpenChange={setOpen}
                open={open}
                title="Connect a key to make this"
            />
        ),
    }
}
