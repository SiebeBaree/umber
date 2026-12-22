import { useCallback, useState } from 'react'

import { useKeys } from '../keys/keys-context'
import { ConnectDialog } from '../settings/connect-dialog'
import { TEMPLATE_MODEL } from './template-model'

/**
 * Templates renders on one model only, so instead of sending someone to
 * Settings it asks for a key that runs it on the spot.
 */
export function useConnectGoogle() {
    const keys = useKeys()
    const [open, setOpen] = useState(false)

    const openDialog = useCallback(() => {
        setOpen(true)
    }, [])

    return {
        /** Null until the vault has answered. */
        connected: keys.ready ? keys.connectedProviders.has('google') : null,
        open,
        setOpen,
        openDialog,
    }
}

export function ConnectGoogleDialog({
    onOpenChange,
    open,
}: {
    readonly open: boolean
    readonly onOpenChange: (open: boolean) => void
}) {
    return (
        <ConnectDialog
            model={TEMPLATE_MODEL}
            onOpenChange={onOpenChange}
            open={open}
            title="Connect a key to make these"
        />
    )
}
