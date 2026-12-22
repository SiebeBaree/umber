import { useCallback, useEffect, type CSSProperties } from 'react'

import { useGallery } from '../gallery/gallery-context'
import { useViewer } from '../viewer/viewer-context'
import type { Shot, ShotPhoto } from './template-set'

/** The landed picture. A click opens it like a picture anywhere else, or picks it. */
export function PhotoButton({
    onPick,
    photo,
    shot,
    shots,
    style,
}: {
    readonly photo: ShotPhoto
    readonly shot: Shot
    /** The set it is in, whose pictures the viewer walks through. */
    readonly shots: readonly Shot[]
    readonly onPick: ((id: string) => void) | undefined
    readonly style: CSSProperties
}) {
    const { open } = useViewer()

    const press = useCallback(() => {
        if (onPick === undefined) {
            open(
                photo.image,
                shots.flatMap((each) => each.photo?.image ?? []),
            )
        } else {
            onPick(shot.id)
        }
    }, [onPick, open, photo.image, shot.id, shots])

    return (
        <button
            aria-label={onPick === undefined ? shot.card.title : `Use ${shot.card.title}`}
            className="block w-full cursor-pointer rounded-2xl outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            onClick={press}
            type="button"
        >
            <img
                alt=""
                className="block w-full rounded-2xl object-cover shadow-[0_16px_40px_-18px_var(--umber-glass-shadow)] inset-ring inset-ring-ink/10"
                draggable={false}
                src={photo.image.url}
                style={style}
            />
        </button>
    )
}

/** A picture deleted in the viewer leaves its prompt behind, ready to be made again. */
export function usePromptAfterDelete({ id, photo }: Shot, startEditing: (id: string) => void) {
    const { creations } = useGallery()
    const deleted = photo !== null && creations?.gone.has(photo.image.id) === true

    useEffect(() => {
        if (deleted) {
            startEditing(id)
        }
    }, [deleted, id, startEditing])
}
