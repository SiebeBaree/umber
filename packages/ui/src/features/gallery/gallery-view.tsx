import { motionValue, type MotionValue } from 'motion/react'
import { useState, type ReactNode } from 'react'

import { requiredContext } from '../../lib/required-context'
import { useFolders } from './folders'
import { useGallery } from './gallery-context'
import type { Creation } from './records'
import { knownWords, matchesSearch, parseSearch } from './search-query'
import { useSelection, type Selection } from './use-selection'
import { rootOf } from './versions'

const FOLDER = 'folder:'

export type GalleryTab = 'all' | 'favourites' | 'deleted' | `${typeof FOLDER}${string}`

export function folderTab(name: string): GalleryTab {
    return `${FOLDER}${name}`
}

/** The folder a tab stands for, if it stands for one. */
export function folderOf(tab: GalleryTab): string | undefined {
    return tab.startsWith(FOLDER) ? tab.slice(FOLDER.length) : undefined
}

interface GalleryViewApi {
    readonly tab: GalleryTab
    readonly openTab: (tab: GalleryTab) => void
    readonly search: string
    readonly setSearch: (search: string) => void
    /** What the wall shows, in its order. */
    readonly shown: readonly Creation[]
    readonly selection: Selection
    /** The creations behind it. */
    readonly selected: readonly Creation[]
    /** How far the wall is scrolled, which outlasts a visit to another page. */
    readonly scroll: MotionValue<number>
}

const [GalleryViewContext, useGalleryView] = requiredContext<GalleryViewApi>('the gallery view')

export { useGalleryView }

/**
 * The tab someone opened. A folder can go with the last picture in it, and then
 * All shows, until an undo brings the folder back.
 */
function useOpenTab() {
    const { names } = useFolders()
    const [opened, setOpened] = useState<GalleryTab>('all')
    const folder = folderOf(opened)
    const tab = folder === undefined || names.includes(folder) ? opened : 'all'

    return [tab, setOpened] as const
}

/** What a tab holds. */
function useInTab(tab: GalleryTab): readonly Creation[] {
    const { deleted, kept } = useGallery()
    const name = folderOf(tab)

    if (name !== undefined) {
        return kept.filter(({ folder }) => folder === name)
    }

    if (tab === 'favourites') {
        return kept.filter(({ favorite }) => favorite)
    }

    return tab === 'deleted' ? deleted : kept
}

function useFound(creations: readonly Creation[], search: string): readonly Creation[] {
    const { deleted, kept } = useGallery()

    if (search.trim() === '') {
        return creations
    }

    const query = parseSearch(search, knownWords(creations, Date.now()))
    const words = new Map([...kept, ...deleted].map(({ id, prompt }) => [id, prompt]))

    return creations.filter((creation) =>
        matchesSearch(creation, query, words.get(rootOf(creation))),
    )
}

/**
 * What someone is looking at in the gallery. The wall draws it, the bar searches
 * it and acts on what is selected, and an open picture walks through it.
 */
export function GalleryViewProvider({ children }: { readonly children: ReactNode }) {
    const [tab, setTab] = useOpenTab()
    const [search, setSearch] = useState('')
    const [scroll] = useState(() => motionValue(0))
    const shown = useFound(useInTab(tab), search)
    const selection = useSelection(shown.map(({ id }) => id))
    const selected = shown.filter(({ id }) => selection.has(id))

    const api: GalleryViewApi = {
        tab,
        openTab: (next) => {
            if (next !== tab) {
                scroll.set(0)
                selection.clear()
            }

            setTab(next)
        },
        search,
        setSearch: (next) => {
            scroll.set(0)
            setSearch(next)
        },
        shown,
        selection,
        selected,
        scroll,
    }

    return <GalleryViewContext value={api}>{children}</GalleryViewContext>
}
