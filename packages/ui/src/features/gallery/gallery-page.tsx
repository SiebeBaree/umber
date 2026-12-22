import { useViewer } from '../viewer/viewer-context'
import { useGalleryShortcuts, useOpenEntry, useTileActions } from './gallery-actions'
import { useGallery, useSearchable } from './gallery-context'
import { NothingToShow } from './gallery-empty-state'
import { SearchBar } from './search-bar'
import { SelectionDock } from './selection-dock'
import { useGalleryEntries } from './use-gallery-entries'
import { useGallerySelection } from './use-gallery-selection'
import { Wall } from './wall'

/**
 * The gallery: the wall, and what floats over it. A search field when asked for,
 * and a dock while something is selected.
 */
export function GalleryPage() {
    const { search } = useGallery()
    const { isOpen } = useViewer()
    const gallery = useGalleryEntries()
    const { marquee, select, selected, selection } = useGallerySelection(gallery.entries)
    const actions = useTileActions(useOpenEntry(gallery.entries), select)
    const searchable = useSearchable()

    useGalleryShortcuts(gallery, selection, !isOpen)

    return (
        <>
            <SearchBar enabled={searchable && !isOpen} known={gallery.known} />

            {gallery.loaded && gallery.entries.length === 0 ? (
                <NothingToShow searching={gallery.searching} />
            ) : (
                <Wall
                    actions={actions}
                    entries={gallery.entries}
                    marquee={marquee}
                    search={search}
                    selection={selection}
                />
            )}

            <SelectionDock
                actions={actions}
                inTrash={gallery.inTrash}
                onClear={selection.clear}
                selected={selected}
            />
        </>
    )
}
