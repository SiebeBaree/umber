import { useCallback, useRef } from 'react'

import { Button } from '../../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../components/ui/dialog'
import type { VaultConnection } from '../keys/vault'
import type { KeyProvider } from './key-providers'

/**
 * The question asked before a key leaves the vault.
 *
 * Removing one is not destructive the way deleting a picture is, the key still
 * exists at the company it is from, but it is a step that quietly switches off
 * every model behind it, and it is one small button away from the rest of the
 * list.
 */

export interface RemoveKeyTarget {
    readonly provider: KeyProvider
    readonly connection: VaultConnection
}

export interface RemoveKeyDialogProps {
    /** The connection awaiting an answer, or null when none is. */
    readonly target: RemoveKeyTarget | null
    readonly onConfirm: () => void
    readonly onCancel: () => void
}

/** Cancel first in the DOM, so the dialog opens with focus on the harmless one. */
function ConfirmActions({
    onCancel,
    onConfirm,
}: {
    readonly onConfirm: () => void
    readonly onCancel: () => void
}) {
    return (
        <div className="mt-5 flex justify-end gap-2">
            <Button onClick={onCancel} size="sm" variant="ghost">
                Cancel
            </Button>
            <Button
                className="text-rose-600 hover:text-rose-700"
                onClick={onConfirm}
                size="sm"
                variant="glass"
            >
                Remove key
            </Button>
        </div>
    )
}

export function RemoveKeyDialog({ onCancel, onConfirm, target }: RemoveKeyDialogProps) {
    const handleOpenChange = useCallback(
        (open: boolean) => {
            if (!open) {
                onCancel()
            }
        },
        [onCancel],
    )

    /*
     * The panel keeps naming the company right through the exit animation:
     * emptying it the moment the dialog closes would resize the panel
     * mid-flight. Written during render, which is safe because the same input
     * always produces the same value.
     */
    const lastShown = useRef<RemoveKeyTarget | null>(null)

    if (target !== null) {
        lastShown.current = target
    }

    const shown = target ?? lastShown.current

    return (
        <Dialog onOpenChange={handleOpenChange} open={target !== null}>
            <DialogContent className="max-w-sm" showClose={false}>
                <DialogTitle className="pe-0">Remove your {shown?.provider.name} key?</DialogTitle>
                <DialogDescription>
                    Umber forgets it. The key itself keeps working at {shown?.provider.name}.
                </DialogDescription>

                <ConfirmActions onCancel={onCancel} onConfirm={onConfirm} />
            </DialogContent>
        </Dialog>
    )
}
