import { Search } from 'lucide-react'
import type { KeyboardEvent } from 'react'

import { isMeantEnter } from '../../lib/use-shortcut'
import { useCreate } from '../create/create-context'
import { useGalleryView } from '../gallery/gallery-view'
import { useGo } from '../navigation/where'

/** Finds a picture. Enter opens the first one, or makes it when there is none. What was deleted can only be found. */
export function SearchBar() {
    const { search, setSearch, shown, tab } = useGalleryView()
    const { startWith } = useCreate()
    const go = useGo()

    const onKeyDown = (event: KeyboardEvent) => {
        const [first] = shown

        if (!isMeantEnter(event) || search.trim() === '' || tab === 'deleted') {
            return
        }

        // The page it leads to has a field of its own, which this Enter is not for.
        event.preventDefault()

        if (first === undefined) {
            startWith(search)
        } else {
            go.to({ page: 'gallery', piece: first.id })
        }
    }

    return (
        <label className="flex h-13.5 translate-x-(--dx) items-center gap-3 px-4">
            <Search aria-hidden className="text-soft" size={18} />
            <input
                aria-label="Find a picture"
                className="h-full min-w-0 flex-1 text-prompt"
                onChange={({ target }) => setSearch(target.value)}
                onKeyDown={onKeyDown}
                placeholder="Find a picture"
                spellCheck={false}
                value={search}
            />
        </label>
    )
}
