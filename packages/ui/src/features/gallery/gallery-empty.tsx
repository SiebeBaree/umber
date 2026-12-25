import type { ReactNode } from 'react'

import { Button } from '../../components/ui/button'
import { useCreate } from '../create/create-context'
import { useGo } from '../navigation/where'
import { announceCreations, TRASH_DAYS } from './creations-db'
import { useFolders } from './folders'
import { useGallery } from './gallery-context'
import { folderOf, useGalleryView } from './gallery-view'

function Nothing({ children, says }: { readonly says: string; readonly children?: ReactNode }) {
    return (
        <div className="absolute inset-x-0 top-0 bottom-19 grid animate-appear place-content-center justify-items-center gap-4 text-soft">
            <p>{says}</p>
            {children}
        </div>
    )
}

/** What the wall says when there is nothing on it, and what to do about that. */
export function GalleryEmpty() {
    const { search, tab } = useGalleryView()
    const { startWith } = useCreate()
    const { state } = useGallery()
    const { forget } = useFolders()
    const go = useGo()
    const folder = folderOf(tab)

    if (state === 'reading') {
        return null
    }

    if (state === 'unreadable') {
        return (
            <Nothing says="Umber could not read your gallery. Your pictures are still on this computer.">
                <Button onClick={announceCreations}>Try again</Button>
            </Nothing>
        )
    }

    if (search.trim() !== '') {
        return (
            <Nothing says="Nothing here fits those words.">
                <Button onClick={() => startWith(search)}>Make it</Button>
            </Nothing>
        )
    }

    if (folder !== undefined) {
        return (
            <Nothing says="Drag pictures onto the name of this folder.">
                <Button onClick={() => forget(folder)}>Remove this folder</Button>
            </Nothing>
        )
    }

    if (tab === 'favourites') {
        return <Nothing says="Press the heart on a picture to keep it here." />
    }

    if (tab === 'deleted') {
        return <Nothing says={`Nothing here. Deleted pictures stay for ${TRASH_DAYS} days.`} />
    }

    return (
        <Nothing says="Everything you make lands here.">
            <Button onClick={() => go.to({ page: 'new' })}>Make something</Button>
        </Nothing>
    )
}
