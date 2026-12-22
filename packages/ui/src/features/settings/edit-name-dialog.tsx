import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'

import { Button } from '../../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../components/ui/dialog'
import { TextInput } from '../../components/ui/text-input'
import { useProfile } from '../profile/profile-context'

/**
 * The name the create page greets, given, changed or taken back. Saving is a
 * deliberate step rather than every keystroke, so the greeting never cycles
 * through half-typed names. Saving a blank field forgets the name.
 */

/** The typed name, reset to what is stored each time the dialog opens. */
function useNameDraft(open: boolean, onSaved: () => void) {
    const profile = useProfile()
    const [draft, setDraft] = useState(profile.name ?? '')

    useEffect(() => {
        if (open) {
            setDraft(profile.name ?? '')
        }
    }, [open, profile.name])

    const onDraftChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
        setDraft(event.target.value)
    }, [])

    const submit = useCallback(
        (event: FormEvent) => {
            event.preventDefault()

            const name = draft.trim()

            if (name === '') {
                profile.clear()
            } else {
                profile.setName(name)
            }

            onSaved()
        },
        [draft, onSaved, profile],
    )

    return { draft, onDraftChange, submit }
}

/**
 * Radix highlights the whole value when it focuses the first field itself,
 * which greets you with your own name selected for deletion. Take the focus
 * over and drop the caret at the end, the way clicking in would.
 */
function useCaretAtEnd() {
    const ref = useRef<HTMLInputElement>(null)

    const onOpenAutoFocus = useCallback((event: Event) => {
        event.preventDefault()

        const input = ref.current

        if (input === null) {
            return
        }

        input.focus({ preventScroll: true })
        input.setSelectionRange(input.value.length, input.value.length)
    }, [])

    return { ref, onOpenAutoFocus }
}

export interface EditNameDialogProps {
    readonly open: boolean
    readonly onOpenChange: (open: boolean) => void
}

export function EditNameDialog({ onOpenChange, open }: EditNameDialogProps) {
    const close = useCallback(() => {
        onOpenChange(false)
    }, [onOpenChange])

    const { draft, onDraftChange, submit } = useNameDraft(open, close)
    const { ref: field, onOpenAutoFocus } = useCaretAtEnd()

    return (
        <Dialog onOpenChange={onOpenChange} open={open}>
            <DialogContent className="max-w-sm" onOpenAutoFocus={onOpenAutoFocus} showClose={false}>
                {/* The field is first in the DOM, so the dialog opens ready to type. */}
                <form onSubmit={submit}>
                    <DialogTitle className="pe-0">Your name</DialogTitle>
                    <DialogDescription>
                        Umber greets you by it. It stays on this computer.
                    </DialogDescription>

                    <TextInput
                        aria-label="Your name"
                        autoComplete="off"
                        className="mt-4"
                        onChange={onDraftChange}
                        placeholder="Your first name"
                        ref={field}
                        spellCheck={false}
                        value={draft}
                    />

                    <div className="mt-5 flex justify-end gap-2">
                        <Button onClick={close} size="sm" variant="ghost">
                            Cancel
                        </Button>
                        <Button size="sm" type="submit" variant="glass">
                            Save
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    )
}
