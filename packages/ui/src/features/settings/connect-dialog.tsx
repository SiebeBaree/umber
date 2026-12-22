import { useCallback, useEffect, useRef } from 'react'

import { Dialog, DialogContent } from '../../components/ui/dialog'
import { offersOf } from '../create/catalog'
import { ConnectSteps } from './connect-steps'
import { keysThatRun } from './key-owner'
import type { KeyProviderId } from './key-providers'
import type { KeyNeed } from './use-sellers'

export interface ConnectDialogProps extends KeyNeed {
    readonly open: boolean
    readonly onOpenChange: (open: boolean) => void
    readonly title: string
    /** A key that does the job is in the vault, and the dialog has closed. */
    readonly onConnected?: (() => void) | undefined
}

/**
 * Connecting a key, wherever that is asked for: before a first run, for a
 * locked model and from Settings. A key that turns out not to run the model it
 * was asked for is kept all the same, and the dialog says which one does.
 */
export function ConnectDialog({
    model,
    onConnected,
    onOpenChange,
    open,
    settings,
    title,
}: ConnectDialogProps) {
    const isOpen = useRef(open)

    useEffect(() => {
        isOpen.current = open
    }, [open])

    const saved = useCallback(
        (providerId: KeyProviderId): string | null => {
            // OpenRouter answered after the dialog was closed. The key is kept,
            // but nothing may start running from it by itself.
            if (!isOpen.current) {
                return null
            }

            if (model !== undefined && !offersOf(model).some(({ via }) => via === providerId)) {
                return `Key saved, but ${model.name} runs on ${keysThatRun(model)}.`
            }

            onOpenChange(false)
            onConnected?.()

            return null
        },
        [model, onConnected, onOpenChange],
    )

    return (
        <Dialog onOpenChange={onOpenChange} open={open}>
            <DialogContent className="max-w-[25rem]">
                <ConnectSteps model={model} onSaved={saved} settings={settings} title={title} />
            </DialogContent>
        </Dialog>
    )
}
