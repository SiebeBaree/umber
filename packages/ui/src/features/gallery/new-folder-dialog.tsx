import { useCallback, useId, useState, type ChangeEvent, type FormEvent } from 'react'

import { Button } from '../../components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '../../components/ui/dialog'
import { TextInput } from '../../components/ui/text-input'

/** Keeps a name short enough to read in the menu and in the search field. */
const MAX_NAME_LENGTH = 40

function NewFolderForm({ onCreate }: { readonly onCreate: (name: string) => void }) {
    const fieldId = useId()
    const [name, setName] = useState('')
    const trimmed = name.trim()

    const onChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
        setName(event.target.value)
    }, [])

    const submit = useCallback(
        (event: FormEvent<HTMLFormElement>) => {
            event.preventDefault()

            if (trimmed !== '') {
                onCreate(trimmed)
            }
        },
        [onCreate, trimmed],
    )

    return (
        <form className="mt-4" onSubmit={submit}>
            <label className="sr-only" htmlFor={fieldId}>
                Name
            </label>
            <TextInput
                autoComplete="off"
                id={fieldId}
                maxLength={MAX_NAME_LENGTH}
                onChange={onChange}
                placeholder="Name"
                value={name}
            />
            <div className="mt-5 flex justify-end">
                <Button disabled={trimmed === ''} size="sm" type="submit">
                    Create
                </Button>
            </div>
        </form>
    )
}

export function NewFolderDialog({
    onCreate,
    onOpenChange,
    open,
}: {
    readonly open: boolean
    readonly onOpenChange: (open: boolean) => void
    readonly onCreate: (name: string) => void
}) {
    return (
        <Dialog onOpenChange={onOpenChange} open={open}>
            <DialogContent aria-describedby={undefined} className="max-w-xs">
                <DialogTitle>New folder</DialogTitle>
                <NewFolderForm onCreate={onCreate} />
            </DialogContent>
        </Dialog>
    )
}
