import { Check } from 'lucide-react'
import { useCallback, useMemo, type MouseEvent } from 'react'

import { cn } from '../../lib/cn'
import { ratioToCss } from '../create/catalog'
import type { Creation } from './records'
import { TileControls, type SelectRequest, type TileActions } from './tile-controls'
import { DurationBadge, TileImage, TileVideo } from './tile-media'
import { TileMetadata } from './tile-metadata'

/** Asks for creations to be deleted. */
export type DeleteRequest = (ids: readonly string[]) => void

export interface GalleryTileProps {
    readonly image: Creation
    readonly actions: TileActions
    readonly selected: boolean
    /** True once anything is selected, which turns tile clicks into selection. */
    readonly selectionActive: boolean
}

/**
 * The small square in the tile's corner that starts and grows a selection.
 * Hidden until the tile is hovered; once any selection exists it stays on
 * every tile, so the wall reads as a set of checkboxes mid-sweep. Filling
 * with the accent when selected, it is also the tile's loudest "picked" mark.
 */
function SelectToggle({
    image,
    onSelect,
    selected,
    selectionActive,
}: {
    readonly image: Creation
    readonly onSelect: SelectRequest
    readonly selected: boolean
    readonly selectionActive: boolean
}) {
    const toggle = useCallback(
        (event: MouseEvent<HTMLButtonElement>) => {
            onSelect(image.id, event.shiftKey ? 'range' : 'toggle')
        },
        [image.id, onSelect],
    )

    return (
        <button
            aria-label={selected ? `Deselect “${image.prompt}”` : `Select “${image.prompt}”`}
            aria-pressed={selected}
            className={cn(
                'absolute top-2.5 left-2.5 flex size-6 cursor-pointer items-center justify-center rounded-lg outline-none transition-[opacity,background-color,box-shadow,scale] duration-200 ease-out focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-90',
                selected
                    ? 'bg-accent text-accent-ink shadow-[0_4px_12px_-4px_var(--umber-glass-shadow)]'
                    : 'bg-surface/90 inset-ring inset-ring-ink/15 shadow-[0_4px_12px_-4px_var(--umber-glass-shadow)] backdrop-blur-md hover:bg-surface',
                selected || selectionActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
            )}
            data-no-marquee
            onClick={toggle}
            type="button"
        >
            <Check
                aria-hidden
                className={cn(
                    'size-4 transition-[opacity,scale] duration-150 ease-out',
                    selected ? 'scale-100 opacity-100' : 'scale-50 opacity-0',
                )}
                strokeWidth={3}
            />
        </button>
    )
}

/**
 * The picture itself, as a button: opening the piece is an action, and this
 * way it is reachable by keyboard and announced as one. `select-none` keeps a
 * Shift sweep from painting a text selection across the wall.
 */
function TileFace({
    image,
    onActivate,
}: {
    readonly image: Creation
    readonly onActivate: (event: MouseEvent<HTMLButtonElement>) => void
}) {
    const style = useMemo(() => ({ aspectRatio: ratioToCss(image.ratio) }), [image.ratio])

    return (
        <button
            className="relative block w-full cursor-pointer rounded-2xl outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            onClick={onActivate}
            type="button"
        >
            {image.kind === 'video' ? (
                <TileVideo label={image.prompt} src={image.url} style={style} />
            ) : (
                <TileImage label={image.prompt} src={image.url} style={style} />
            )}

            {image.kind === 'video' ? <DurationBadge seconds={image.durationSeconds ?? 0} /> : null}
        </button>
    )
}

/** The accent frame, hugging the picture's own edge. It rides the same hover
 * lift as the media so the two never shear. */
function SelectedFrame({ selected }: { readonly selected: boolean }) {
    return (
        <span
            aria-hidden
            className={cn(
                'pointer-events-none absolute inset-0 rounded-2xl inset-ring-2 inset-ring-accent transition-[opacity,translate] duration-200 ease-out group-hover:-translate-y-0.5',
                selected ? 'opacity-100' : 'opacity-0',
            )}
        />
    )
}

/** A creation, its selection state and hover controls. */
export function GalleryTile({ actions, image, selected, selectionActive }: GalleryTileProps) {
    const inTrash = image.deletedAt !== undefined

    // One click, three meanings, checked in the order a photo library taught:
    // Shift sweeps a range, ⌘ (or a selection already underway) toggles this
    // tile, and a plain click on a quiet wall opens the piece. Something deleted
    // has nothing to open, so there a plain click selects.
    const activate = useCallback(
        (event: MouseEvent<HTMLButtonElement>) => {
            if (event.shiftKey) {
                actions.select(image.id, 'range')
            } else if (event.metaKey || event.ctrlKey || selectionActive || inTrash) {
                actions.select(image.id, 'toggle')
            } else {
                actions.open(image.id)
            }
        },
        [actions, image.id, inTrash, selectionActive],
    )

    return (
        <div className="group relative" data-creation-id={image.id}>
            {/* Selected, the whole tile shrinks as one piece — picture, frame
                and checkmark together, nothing left floating at the old
                bounds — revealing a sliver of canvas around it. */}
            <div
                className={cn(
                    'relative transition-[scale] duration-200 ease-out',
                    selected && 'scale-[0.94]',
                )}
            >
                <TileFace image={image} onActivate={activate} />
                <TileMetadata image={image} />
                <SelectedFrame selected={selected} />
                <SelectToggle
                    image={image}
                    onSelect={actions.select}
                    selected={selected}
                    selectionActive={selectionActive}
                />
                <TileControls actions={actions} hidden={selectionActive} image={image} />
            </div>
        </div>
    )
}
