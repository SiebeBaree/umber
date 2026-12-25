import { useCallback, useEffect, useId, useState, type ChangeEvent } from 'react'

import { Button } from '../../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../components/ui/dialog'
import { TextInput } from '../../components/ui/text-input'
import { useCreationCount } from '../gallery/gallery-context'
import { useHost } from '../host/host-context'
import { useKeys } from '../keys/keys-context'
import { CopiesLeftError, useEraseEverything } from './erase-everything'

/**
 * The question asked before the app is emptied.
 *
 * It lists what will go, with counts, because "everything" is not a quantity
 * anyone can picture. And it asks for the word to be typed out: this is the
 * one action in Umber that no amount of care afterwards can undo, so a click
 * on its own is not enough to trigger it.
 */

/** Typed exactly, give or take case and stray spaces, before the button lives. */
const CONFIRM_WORD = 'ERASE'

interface CountsProps {
    /** Null until the gallery is read. */
    readonly creations: number | null
    readonly keys: number
}

function CountRow({ children, label }: { readonly label: string; readonly children: string }) {
    return (
        <li className="flex items-center justify-between gap-4 py-2.5">
            <span>{label}</span>
            <span className="font-medium tabular-nums">{children}</span>
        </li>
    )
}

/** What goes, itemised. Only the desktop app has copies in a folder. */
function Counts({ creations, keys }: CountsProps) {
    const { library } = useHost()

    return (
        <ul className="mt-4 divide-y divide-ink/[0.06] rounded-2xl bg-ink/[0.03] px-4 text-[13px]">
            <CountRow label="Creations">{creations === null ? '…' : String(creations)}</CountRow>
            {library === undefined ? null : (
                <CountRow label="Copies in your folder">To the system trash</CountRow>
            )}
            <CountRow label="Keys">{String(keys)}</CountRow>
            <CountRow label="Composer settings">Reset</CountRow>
            <CountRow label="Your name">Cleared</CountRow>
        </ul>
    )
}

/** What is left after a try that did not finish, and what to do about it. */
function failureOf(error: unknown): string {
    return error instanceof CopiesLeftError
        ? 'Some copies in your folder could not go to the trash, so delete them there and try again.'
        : 'Some of it could not be erased. Try again.'
}

/** The typed word and the erase itself, reset each time the dialog opens. */
function useEraseFlow(open: boolean, onDone: () => void) {
    const erase = useEraseEverything()
    const [typed, setTyped] = useState('')
    const [busy, setBusy] = useState(false)
    const [failure, setFailure] = useState<string | null>(null)

    useEffect(() => {
        setTyped('')
        setBusy(false)
        setFailure(null)
    }, [open])

    const onTypedChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
        setTyped(event.target.value)
    }, [])

    const confirmed = typed.trim().toUpperCase() === CONFIRM_WORD

    const run = useCallback(() => {
        if (!confirmed || busy) {
            return
        }

        setBusy(true)
        setFailure(null)

        const erased = async () => {
            try {
                await erase()
                onDone()
            } catch (error: unknown) {
                setFailure(failureOf(error))
            } finally {
                setBusy(false)
            }
        }

        void erased()
    }, [confirmed, busy, erase, onDone])

    return { typed, onTypedChange, confirmed, busy, failure, run }
}

type EraseFlow = ReturnType<typeof useEraseFlow>

/** The word, typed out. Nothing below it is clickable until it matches. */
function ConfirmField({ flow }: { readonly flow: EraseFlow }) {
    const fieldId = useId()

    return (
        <>
            <label className="mt-5 block text-[13px] text-muted" htmlFor={fieldId}>
                Type {CONFIRM_WORD} to confirm
            </label>
            <TextInput
                autoComplete="off"
                className="mt-1.5"
                id={fieldId}
                onChange={flow.onTypedChange}
                placeholder={CONFIRM_WORD}
                spellCheck={false}
                value={flow.typed}
            />

            {flow.failure === null ? null : (
                <p className="mt-2 text-[13px] text-rose-600">{flow.failure}</p>
            )}
        </>
    )
}

/** Cancel first in the DOM, so the dialog opens with focus on the harmless one. */
function EraseActions({
    flow,
    onCancel,
}: {
    readonly flow: EraseFlow
    readonly onCancel: () => void
}) {
    return (
        <div className="mt-5 flex justify-end gap-2">
            <Button disabled={flow.busy} onClick={onCancel} size="sm" variant="ghost">
                Cancel
            </Button>
            <Button
                className="text-rose-600 hover:text-rose-700"
                disabled={!flow.confirmed || flow.busy}
                onClick={flow.run}
                size="sm"
                variant="glass"
            >
                {flow.busy ? 'Erasing' : 'Erase everything'}
            </Button>
        </div>
    )
}

interface EraseDataDialogProps {
    readonly open: boolean
    readonly onOpenChange: (open: boolean) => void
}

export function EraseDataDialog({ onOpenChange, open }: EraseDataDialogProps) {
    const keys = useKeys()
    const creations = useCreationCount()

    const close = useCallback(() => {
        onOpenChange(false)
    }, [onOpenChange])

    const flow = useEraseFlow(open, close)

    return (
        <Dialog onOpenChange={onOpenChange} open={open}>
            <DialogContent className="max-w-sm" showClose={false}>
                <DialogTitle className="pe-0">Erase everything?</DialogTitle>
                <DialogDescription>
                    Umber keeps no backup, so this cannot be undone.
                </DialogDescription>

                <Counts creations={creations} keys={keys.connections.length} />
                <ConfirmField flow={flow} />
                <EraseActions flow={flow} onCancel={close} />
            </DialogContent>
        </Dialog>
    )
}
