import { useGalleryShortcuts, useOpenImage, useTileActions } from './gallery-actions'
import { useGallery, useSearchable } from './gallery-context'
import { NothingToShow } from './gallery-empty-state'
import { ImageDetailDialog } from './image-detail-dialog'
import type { Creation } from './records'
import { SearchBar } from './search-bar'
import { SelectionDock } from './selection-dock'
import { useGalleryEntries } from './use-gallery-entries'
import { useGallerySelection } from './use-gallery-selection'
import { Wall } from './wall'

const NOTHING_KEPT: readonly Creation[] = []

/**
 * The gallery: the wall, and what floats over it. A search field when asked for,
 * a dock while something is selected, and one creation at full size.
 */
export function GalleryPage() {
    const { creations, search } = useGallery()
    const kept = creations?.kept ?? NOTHING_KEPT
    const gallery = useGalleryEntries()
    const detail = useOpenImage(kept)
    const { marquee, select, selected, selection } = useGallerySelection(gallery.entries)
    const actions = useTileActions(detail.open, select)
    const searchable = useSearchable()

    useGalleryShortcuts(gallery, detail, selection)

    return (
        <>
            <SearchBar enabled={searchable && detail.image === null} known={gallery.known} />

            {gallery.loaded && gallery.entries.length === 0 ? (
                <NothingToShow searching={gallery.searching} />
            ) : (
                <Wall
                    actions={actions}
                    entries={gallery.entries}
                    marquee={marquee}
                    searchOpen={search !== null}
                    selection={selection}
                />
            )}

            <SelectionDock
                actions={actions}
                inTrash={gallery.inTrash}
                onClear={selection.clear}
                selected={selected}
            />

            <ImageDetailDialog
                image={detail.image}
                onDelete={detail.remove}
                onOpenChange={detail.close}
                onSelectVersion={detail.open}
                versions={kept}
            />
        </>
    )
}
