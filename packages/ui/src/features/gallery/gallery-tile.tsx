import { Check, Download, Play, Trash2, Undo2 } from 'lucide-react'
import { useState, type MouseEvent } from 'react'

import { cn } from '../../lib/cn'
import { urlOf } from '../../lib/url-of'
import { useGo } from '../navigation/where'
import { Frame } from '../pictures/frame'
import { OpenButton } from '../pictures/open-button'
import { Photo } from '../pictures/photo'
import { LikeButton, TileActions, TileButton } from '../pictures/tile-actions'
import { usePictureActions } from '../pictures/use-picture-actions'
import { Waiting } from '../pictures/waiting'
import { DeleteForGood } from './delete-for-good'
import { useGallery } from './gallery-context'
import { useGalleryView } from './gallery-view'
import type { Place } from './justify'
import type { Creation } from './records'
import type { Slot } from './slots'
import { useRow } from './use-row'

/** Selects one, and with Shift everything up to it. */
function Tick({ creation }: { readonly creation: Creation }) {
    const { selection } = useGalleryView()
    const isSelected = selection.has(creation.id)

    return (
        <button
            aria-label={`Select "${creation.prompt}"`}
            aria-pressed={isSelected}
            className={cn(
                'press absolute top-2 left-2 grid size-6.5 place-items-center rounded-tick group-has-data-flying/tile:hidden focus-visible:opacity-100',
                isSelected
                    ? 'bg-accent text-white shadow-low'
                    : 'bg-white/70 text-transparent shadow-low inset-ring-[1.5px] inset-ring-white',
                selection.ids.length === 0 &&
                    'opacity-0 group-hover/tile:opacity-100 in-data-holding:hidden',
            )}
            onClick={({ shiftKey }) =>
                shiftKey ? selection.extend(creation.id) : selection.toggle(creation.id)
            }
            type="button"
        >
            <Check aria-hidden className="stroke-3" size={16} />
        </button>
    )
}

function Actions({ creation }: { readonly creation: Creation }) {
    const { putBack, remove } = useGallery()
    const { save } = usePictureActions()

    return (
        <TileActions>
            {creation.deletedAt === undefined ? (
                <>
                    <LikeButton className="size-8" creation={creation} iconSize={16} />
                    <TileButton
                        icon={Download}
                        label="Save"
                        onClick={() => void save([creation])}
                    />
                    <TileButton
                        icon={Trash2}
                        label="Delete"
                        onClick={() => remove([creation.id])}
                    />
                </>
            ) : (
                <>
                    <TileButton
                        icon={Undo2}
                        label="Put back"
                        onClick={() => putBack([creation.id])}
                    />
                    <DeleteForGood creations={[creation]}>
                        <TileButton icon={Trash2} label="Delete for good" />
                    </DeleteForGood>
                </>
            )}
        </TileActions>
    )
}

/** What a clip does while the pointer is on it. */
function Preview({ clip }: { readonly clip: Blob }) {
    return (
        <video
            autoPlay
            className="absolute inset-0 size-full animate-appear object-cover"
            muted
            playsInline
            src={urlOf(clip)}
        />
    )
}

/** Around a selected one, outside its edges. */
function Ring({ isOn }: { readonly isOn: boolean }) {
    return (
        <span
            className={cn(
                'pointer-events-none absolute -inset-1 rounded-sheet inset-ring-[2.5px] inset-ring-accent transition-[opacity,scale] duration-300 ease-pop',
                !isOn && 'scale-97 opacity-0',
            )}
        />
    )
}

function Made({ creation }: { readonly creation: Creation }) {
    const { selection } = useGalleryView()
    const go = useGo()
    const [isPointedAt, setPointedAt] = useState(false)
    const { deletedAt, id, image, kind, prompt } = creation
    const isClip = kind === 'video'
    // Only in the trash, and while others are selected.
    const isToSelect = deletedAt !== undefined || selection.ids.length > 0

    const onClick = ({ ctrlKey, metaKey, shiftKey }: MouseEvent) => {
        if (shiftKey) {
            selection.extend(id)
        } else if (metaKey || ctrlKey || isToSelect) {
            selection.toggle(id)
        } else {
            go.to({ page: 'gallery', piece: id })
        }
    }

    return (
        <div
            className="absolute inset-0"
            onPointerEnter={() => setPointedAt(isClip)}
            onPointerLeave={() => setPointedAt(false)}
        >
            <Frame id={id} level="wall">
                <Photo creation={creation} />
                {isPointedAt ? <Preview clip={image} /> : null}
            </Frame>
            <Ring isOn={selection.has(id)} />
            {isClip && !isPointedAt ? (
                <Play
                    aria-hidden
                    className="pointer-events-none absolute bottom-3 left-3 fill-white text-white drop-shadow-icon"
                    size={16}
                />
            ) : null}
            <OpenButton
                about={prompt}
                data-hold={id}
                does={isToSelect ? 'Select' : 'Open'}
                onClick={onClick}
            />
            <Tick creation={creation} />
            <Actions creation={creation} />
        </div>
    )
}

/** One place on the wall. It slides to another when what is around it changes. */
export function GalleryTile({ box, slot }: { readonly box: Place; readonly slot: Slot }) {
    const go = useGo()
    const tile = useRow(box.row)
    const { creation, job, key } = slot

    return (
        <div
            className={cn(
                'group/tile @container/tile absolute top-0 left-0 transition-[translate,width,height,opacity] duration-450 ease-settle',
                'has-data-flying:z-10 has-data-flying:transition-none in-data-away:opacity-0 in-data-away:duration-200 in-data-still:transition-none',
            )}
            ref={tile}
            style={{ translate: `${box.x}px ${box.y}px`, width: box.width, height: box.height }}
        >
            {job ? (
                <>
                    <Frame id={key} level="wall">
                        <Waiting job={job} />
                    </Frame>
                    <OpenButton
                        about={job.prompt}
                        onClick={() =>
                            go.to(
                                job.parentId === undefined
                                    ? { page: 'run', run: job.runId }
                                    : { page: 'gallery', piece: job.parentId },
                            )
                        }
                    />
                </>
            ) : (
                <Made creation={creation} />
            )}
        </div>
    )
}
