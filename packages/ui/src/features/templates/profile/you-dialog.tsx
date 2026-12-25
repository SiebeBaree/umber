import { ImagePlus, X } from 'lucide-react'
import { useCallback, useState, type ChangeEvent } from 'react'

import { Button } from '../../../components/ui/button'
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '../../../components/ui/dialog'
import { Tooltip } from '../../../components/ui/tooltip'
import { useTemplates } from '../templates-context'
import { useFilePicker } from '../use-file-picker'
import type { PickedPhoto } from '../use-photo-list'
import type { YouPhotosApi } from './use-you-photos'
import { MAX_YOU_PHOTOS } from './you-photos'

// Filters bring plastic skin into every render and old photos the wrong hair.
// Models trust the first picture most, and only a full length one shows a build.
const TIP = 'Recent and without filters, a clear front view first and one full length.'

function PhotoSlot({
    disabled,
    index,
    onRemove,
    photo,
}: {
    readonly photo: PickedPhoto
    readonly index: number
    readonly disabled: boolean
    readonly onRemove: (id: string) => void
}) {
    const remove = useCallback(() => {
        onRemove(photo.id)
    }, [onRemove, photo.id])

    return (
        <li className="relative aspect-square">
            <img
                alt={`You, number ${index + 1}`}
                className="size-full rounded-xl object-cover inset-ring inset-ring-ink/10"
                draggable={false}
                src={photo.url}
            />
            <Button
                aria-label={`Remove photo ${index + 1}`}
                className="absolute top-1 right-1 size-6 [&_svg]:size-3.5"
                disabled={disabled}
                onClick={remove}
                size="icon-sm"
                variant="overlay"
            >
                <X aria-hidden />
            </Button>
        </li>
    )
}

const ADD_TILE_CLASSES =
    'flex size-full cursor-pointer items-center justify-center rounded-xl border border-dashed border-ink/20 text-muted transition-colors duration-200 ease-out outline-none hover:border-ink/35 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

function AddTile({ onPick }: { readonly onPick: () => void }) {
    return (
        <li className="aspect-square">
            <Tooltip label={TIP}>
                <button
                    aria-label="Add photos"
                    className={ADD_TILE_CLASSES}
                    onClick={onPick}
                    type="button"
                >
                    <ImagePlus aria-hidden className="size-5" />
                </button>
            </Tooltip>
        </li>
    )
}

/**
 * The stored photos, then one tile to add more while there is room. They stay
 * while a set renders: what is still waiting would be made without the person.
 */
function PhotoGrid({ busy, you }: { readonly you: YouPhotosApi; readonly busy: boolean }) {
    const { add } = you

    const addPicked = useCallback(
        (files: readonly File[]) => {
            void add(files)
        },
        [add],
    )
    const { input, pick } = useFilePicker(addPicked)

    return (
        <>
            <ul className="mt-5 grid grid-cols-5 gap-2">
                {you.photos.map((photo, index) => (
                    <PhotoSlot
                        disabled={busy}
                        index={index}
                        key={photo.id}
                        onRemove={you.remove}
                        photo={photo}
                    />
                ))}

                {you.photos.length < MAX_YOU_PHOTOS ? <AddTile onPick={pick} /> : null}
            </ul>
            {input}
        </>
    )
}

/** The user's word that these photos may be used. Kept, so it is asked once. */
function PermissionCheck({
    allowed,
    onAllow,
}: {
    readonly allowed: boolean
    readonly onAllow: (allowed: boolean) => void
}) {
    const change = useCallback(
        (event: ChangeEvent<HTMLInputElement>) => {
            onAllow(event.target.checked)
        },
        [onAllow],
    )

    return (
        <label className="mt-5 flex cursor-pointer items-start gap-2.5 text-sm select-none">
            <input
                checked={allowed}
                className="mt-0.5 size-4 shrink-0 cursor-pointer accent-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                onChange={change}
                type="checkbox"
            />
            This is me or I have permission, and everyone is over 18.
        </label>
    )
}

function YouForm() {
    const { allow, allowed, busy, you } = useTemplates().profile
    // Asked while this dialog opened without an answer, so the line does not
    // vanish from under the pointer once it is ticked.
    const [asking] = useState(!allowed)
    const hasPhotos = you.photos.length > 0

    return (
        <>
            <PhotoGrid busy={busy} you={you} />

            {you.error === null ? null : (
                <p className="mt-3 text-[13px] text-rose-600" role="alert">
                    {you.error}
                </p>
            )}

            {asking && hasPhotos ? <PermissionCheck allowed={allowed} onAllow={allow} /> : null}

            <div className="mt-6 flex justify-end">
                <DialogClose asChild>
                    <Button disabled={hasPhotos && !allowed}>Done</Button>
                </DialogClose>
            </div>
        </>
    )
}

interface YouDialogProps {
    readonly open: boolean
    readonly onOpenChange: (open: boolean) => void
}

/** Focus starts on the dialog itself: on the add button it would open that button's tooltip. */
function focusDialog(event: Event) {
    event.preventDefault()

    if (event.currentTarget instanceof HTMLElement) {
        event.currentTarget.focus()
    }
}

/** Adding and removing the photos every profile photo is made from. */
export function YouDialog({ onOpenChange, open }: YouDialogProps) {
    return (
        <Dialog onOpenChange={onOpenChange} open={open}>
            <DialogContent className="max-w-lg outline-none" onOpenAutoFocus={focusDialog}>
                <DialogTitle>Your photos</DialogTitle>
                <DialogDescription>
                    Kept on this computer and sent to the model with every photo.
                </DialogDescription>
                <YouForm />
            </DialogContent>
        </Dialog>
    )
}
