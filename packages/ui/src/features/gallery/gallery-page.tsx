import { FolderPlus } from 'lucide-react'
import { useState } from 'react'

import { Button, IconButton } from '../../components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover'
import { Tabs } from '../../components/ui/tabs'
import { useShortcut, type Shortcut } from '../../lib/use-shortcut'
import { HeadRow } from '../navigation/head-row'
import { FolderName } from './folder-name'
import { useFiling, useFolders } from './folders'
import { useGallery } from './gallery-context'
import { useGalleryTabs } from './gallery-tabs'
import { folderTab, useGalleryView } from './gallery-view'
import { Wall } from './wall'

const SELECT_ALL: Shortcut = { key: 'a', meta: true }
const DELETE: Shortcut = { key: 'Backspace' }

/** Makes a folder and goes there, with whatever is selected. */
function NewFolder() {
    const { openTab, selection, tab } = useGalleryView()
    const { make } = useFolders()
    const fileUnder = useFiling()
    const [isOpen, setOpen] = useState(false)

    const add = (name: string) => {
        const folder = make(name)

        if (tab !== 'deleted' && selection.ids.length > 0) {
            void fileUnder(selection.ids, folder)
        }

        openTab(folderTab(folder))
        setOpen(false)
    }

    return (
        <Popover onOpenChange={setOpen} open={isOpen}>
            <PopoverTrigger asChild>
                <IconButton icon={FolderPlus} label="New folder" />
            </PopoverTrigger>
            <PopoverContent align="start">
                <FolderName onName={add} />
            </PopoverContent>
        </Popover>
    )
}

function GalleryHead() {
    const { openTab, selection, shown, tab } = useGalleryView()
    const tabs = useGalleryTabs()
    const canSelect = shown.length > 0 && selection.ids.length === 0

    return (
        <HeadRow>
            <Tabs
                className="scroll-row"
                label="Gallery"
                onChange={openTab}
                tabs={tabs}
                value={tab}
            />
            <NewFolder />
            {canSelect ? (
                <Button className="ms-auto" look="quiet" onClick={selection.selectAll}>
                    Select all
                </Button>
            ) : null}
        </HeadRow>
    )
}

/** Everything that was ever made. `open` is the picture that is open on top of it. */
export function GalleryPage({ open }: { readonly open: string | undefined }) {
    const { selection, tab } = useGalleryView()
    const { remove } = useGallery()
    const isAway = open !== undefined

    useShortcut(SELECT_ALL, selection.selectAll, !isAway)
    useShortcut(
        DELETE,
        () => {
            remove(selection.ids)
            selection.clear()
        },
        !isAway && tab !== 'deleted' && selection.ids.length > 0,
    )

    return (
        <>
            {isAway ? null : <GalleryHead />}
            <Wall open={open} />
        </>
    )
}
