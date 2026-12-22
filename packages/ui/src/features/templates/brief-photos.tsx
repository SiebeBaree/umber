import { ImagePlus, X } from 'lucide-react'
import { useCallback, useMemo, useRef } from 'react'

import { Button } from '../../components/ui/button'
import { Tooltip } from '../../components/ui/tooltip'
import { AssetDropOverlay, useAssetDropzone } from '../create/asset-dropzone'
import type { AssetCapabilities } from '../create/catalog'
import { PHOTO_TYPES } from './fit-photo'
import type { BriefApi } from './use-brief'
import { useFilePicker } from './use-file-picker'
import type { PickedPhoto } from './use-photo-list'

/**
 * The pictures in a template's bar: the ones added, and a way to add more by
 * picking, pasting or dropping them on the window.
 */

function PhotoThumb({
    onRemove,
    photo,
}: {
    readonly photo: PickedPhoto
    readonly onRemove: (id: string) => void
}) {
    const remove = useCallback(() => {
        onRemove(photo.id)
    }, [onRemove, photo.id])

    return (
        <li className="group relative size-9">
            <img
                alt=""
                className="size-full rounded-[0.65rem] object-cover inset-ring inset-ring-ink/10"
                draggable={false}
                src={photo.url}
            />
            <Button
                aria-label="Remove this picture"
                className="absolute -top-1.5 -right-1.5 size-5 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [&_svg]:size-3"
                onClick={remove}
                size="icon-sm"
                variant="overlay"
            >
                <X aria-hidden />
            </Button>
        </li>
    )
}

function AddButton({
    label,
    onPick,
    prominent,
}: {
    readonly label: string
    readonly onPick: () => void
    readonly prominent: boolean
}) {
    if (prominent) {
        return (
            <Button onClick={onPick} variant="glass">
                <ImagePlus aria-hidden />
                {label}
            </Button>
        )
    }

    return (
        <Tooltip label={label}>
            <Button aria-label={label} onClick={onPick} size="icon" variant="ghost">
                <ImagePlus aria-hidden />
            </Button>
        </Tooltip>
    )
}

export interface BriefPhotosProps {
    readonly brief: BriefApi
    /** Names the button, spelled out on it while the template cannot start without a picture. */
    readonly label: string
    readonly required: boolean
}

export function BriefPhotos({ brief, label, required }: BriefPhotosProps) {
    const { add, max, photos, remove } = brief
    const full = photos.length >= max
    const { input, pick } = useFilePicker(add)
    const groupRef = useRef<HTMLDivElement>(null)

    const takes = useMemo<AssetCapabilities>(
        () => ({
            frames: false,
            lastFrame: false,
            maxReferences: full ? 0 : max,
            types: PHOTO_TYPES,
        }),
        [full, max],
    )

    const addDropped = useCallback(
        (files: FileList) => {
            add([...files])
        },
        [add],
    )

    const dropzone = useAssetDropzone(takes, addDropped, groupRef)

    return (
        <div className="contents" ref={groupRef}>
            {photos.length === 0 ? null : (
                <ul className="flex gap-1.5 ps-1">
                    {photos.map((photo) => (
                        <PhotoThumb key={photo.id} onRemove={remove} photo={photo} />
                    ))}
                </ul>
            )}
            {full ? null : (
                <AddButton
                    label={label}
                    onPick={pick}
                    prominent={required && photos.length === 0}
                />
            )}
            {input}
            <AssetDropOverlay dropzone={dropzone} />
        </div>
    )
}
