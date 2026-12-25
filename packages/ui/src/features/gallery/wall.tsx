import { useEffect } from 'react'

import { cn } from '../../lib/cn'
import { MarqueeOverlay } from './marquee'
import { Masonry } from './masonry-grid'
import type { TileActions } from './tile-controls'
import type { GalleryEntry } from './use-gallery-entries'
import type { GallerySelection } from './use-gallery-selection'

/**
 * The pictures, in a masonry of the shapes they were made in. The extra padding
 * at the bottom keeps the last row clear of the selection dock, and the padding
 * at the top makes room for the search field.
 *
 * The root div is the marquee's surface: full-bleed and full-height, so a
 * sweep can start from any pixel of the page — the margins beside the wall
 * and the space below it included. The strip at the top annexes the header's
 * bottom padding for sweeps too: it lies over the empty band under the nav
 * pill (the header is `py-4` around an `h-11` row, so the band is the 1rem
 * above `main`), `fixed` so the scroll container cannot clip it, `no-drag`
 * so Electron yields it, and inside this div so its presses bubble into the
 * same handler. The header's controls end above it, and the rest of the
 * header stays the window's drag handle. `select-none` keeps a sweep from
 * painting text selections on the way through, and the heading is for screen
 * readers, which otherwise land on an unlabelled wall of images.
 */
export function Wall({
    actions,
    entries,
    marquee,
    search,
    selection,
}: Pick<GallerySelection, 'marquee' | 'selection'> & {
    readonly entries: readonly GalleryEntry[]
    readonly search: string | null
    readonly actions: TileActions
}) {
    const { containerRef } = marquee
    const words = search?.trim() ?? ''

    // What a search finds starts at the top, however far down the wall it began.
    useEffect(() => {
        containerRef.current?.scrollIntoView()
    }, [containerRef, words])

    return (
        <div
            className={cn(
                'flex w-full flex-1 flex-col transition-[padding] duration-200 ease-out select-none',
                search === null ? 'pt-2' : 'pt-15',
                selection.active ? 'pb-28' : 'pb-16',
            )}
            onPointerDown={marquee.onPointerDown}
            ref={containerRef}
        >
            <div aria-hidden className="no-drag fixed inset-x-0 top-[3.75rem] h-4" />
            <h1 className="sr-only">Gallery</h1>
            <div className="mx-auto w-full max-w-6xl px-6">
                <Masonry
                    actions={actions}
                    entries={entries}
                    selectedIds={selection.selectedIds}
                    selectionActive={selection.active}
                />
            </div>

            <MarqueeOverlay rect={marquee.rect} />
        </div>
    )
}
