import type { MouseEvent } from 'react'

import { useSize, type Box, type Size } from '../../lib/use-size'
import { useGeneration } from '../generate/generation-context'
import { GalleryEmpty } from './gallery-empty'
import { GalleryTile } from './gallery-tile'
import { useGalleryView } from './gallery-view'
import { justify, overlaps } from './justify'
import { madeSlot, wallSlots, type Placed, type Slot } from './slots'
import { useHands } from './use-hands'
import { COVERED, useIsStill, useReturn, useReveal, useWallScroll } from './use-wall-scroll'

/** Beside the pictures, on both sides together. */
const MARGINS = 24

/** What is on the wall. All of it has what is being made right now as well. */
function useSlots(): readonly Slot[] {
    const { search, shown, tab } = useGalleryView()
    const { jobs } = useGeneration()

    return tab === 'all' && search.trim() === ''
        ? wallSlots(jobs, shown)
        : shown.map((creation) => madeSlot(creation))
}

/** Where all of it belongs, as soon as it is known how wide the wall is. */
function usePlaces(size: Size | null) {
    const slots = useSlots()
    const ratios = size === null ? [] : slots.map(({ ratio }) => ratio)
    const { boxes, height } = justify(ratios, (size?.width ?? 0) - MARGINS)
    const places = slots.flatMap((slot, at): readonly Placed[] => {
        const box = boxes[at]

        return box === undefined ? [] : [{ box, slot }]
    })

    return { height, isEmpty: slots.length === 0, places }
}

function touching(places: readonly Placed[], area: Box): readonly Placed[] {
    return places.filter(({ box }) => overlaps(box, area))
}

/** Every picture whole, in rows from side to side. `open` is the one that is open on top of it. */
export function Wall({ open }: { readonly open: string | undefined }) {
    const { selection } = useGalleryView()
    const [area, size] = useSize<HTMLDivElement>()
    const { height, isEmpty, places } = usePlaces(size)
    const { inView, onScroll } = useWallScroll(area, size, places)
    const { lasso, onPointerDown } = useHands((box) =>
        touching(places, box).flatMap(({ slot }) => slot.creation?.id ?? []),
    )
    const isStill = useIsStill()

    useReturn(area, open)
    useReveal(area, size, open, places.find(({ slot }) => slot.creation?.id === open)?.box)

    const onClick = ({ target }: MouseEvent) => {
        if (target instanceof Element && target.closest('button') === null) {
            selection.clear()
        }
    }

    return (
        // Everything a click does here has a key as well: Escape clears the selection.
        // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
        <div
            className="absolute inset-x-0 top-12 bottom-0 overflow-y-auto rounded-b-sheet scrollbar-none"
            data-away={open === undefined ? undefined : ''}
            data-still={isStill || undefined}
            inert={open !== undefined}
            onClick={onClick}
            onPointerDown={onPointerDown}
            onScroll={({ currentTarget }) => onScroll(currentTarget)}
            ref={area}
        >
            <div className="relative mx-3 mt-1.5" style={{ height: height + COVERED }}>
                {touching(places, inView).map(({ box, slot }) => (
                    <GalleryTile box={box} key={slot.key} slot={slot} />
                ))}
                <div
                    className="pointer-events-none absolute top-0 left-0 z-20 rounded-tick bg-accent/12 inset-ring inset-ring-accent/60"
                    hidden
                    ref={lasso}
                />
            </div>
            {isEmpty ? <GalleryEmpty /> : null}
        </div>
    )
}
