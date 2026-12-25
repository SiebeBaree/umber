import type { Tab } from '../../components/ui/tabs'
import { TAB_NAMES, useFolders } from './folders'
import { folderTab, type GalleryTab } from './gallery-view'

/** Everything the gallery can be looked at by. */
export function useGalleryTabs(): readonly Tab<GalleryTab>[] {
    const { names } = useFolders()

    return [
        { value: 'all', label: TAB_NAMES.all },
        { value: 'favourites', label: TAB_NAMES.favourites },
        ...names.map((name) => ({ value: folderTab(name), label: name })),
        { value: 'deleted', label: TAB_NAMES.deleted },
    ]
}
