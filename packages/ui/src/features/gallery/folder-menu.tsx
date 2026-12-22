import { Folder } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'

import { Button } from '../../components/ui/button'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu'
import { Tooltip } from '../../components/ui/tooltip'
import { useGallery } from './gallery-context'
import { NewFolderDialog } from './new-folder-dialog'
import type { Creation } from './records'
import { folderNames } from './search-query'
import { useGalleryWrites } from './use-gallery-writes'

/** The folders in use, with a check at the one the whole selection is in. */
function FolderList({
    folders,
    onPick,
    selected,
}: {
    readonly folders: readonly string[]
    readonly selected: readonly Creation[]
    readonly onPick: (folder: string) => void
}) {
    const shared = folders.find((name) => selected.every(({ folder }) => folder === name))

    if (folders.length === 0) {
        return null
    }

    return (
        <>
            <DropdownMenuRadioGroup onValueChange={onPick} value={shared ?? ''}>
                {folders.map((folder) => (
                    <DropdownMenuRadioItem key={folder} value={folder}>
                        <span className="truncate">{folder}</span>
                    </DropdownMenuRadioItem>
                ))}
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
        </>
    )
}

interface FilingProps {
    readonly selected: readonly Creation[]
    /** Called once they are filed, and not when that failed. */
    readonly onFiled?: (() => void) | undefined
}

/**
 * Files the selected creations. A folder is only a name on a creation, so making
 * one is filing something under a new name, and a folder nobody uses is gone.
 */
function useFiling({ onFiled, selected }: FilingProps) {
    const { creations } = useGallery()
    const { patch } = useGalleryWrites()
    const folders = useMemo(() => folderNames(creations?.kept ?? []), [creations])

    const file = useCallback(
        async (folder: string | null) => {
            const ids = selected.map(({ id }) => id)

            if (await patch(ids, { folder: folder ?? undefined })) {
                onFiled?.()
            }
        },
        [onFiled, patch, selected],
    )

    // "launch" is the "Launch" that is already there.
    const create = useCallback(
        (name: string) => {
            file(folders.find((folder) => folder.toLowerCase() === name.toLowerCase()) ?? name)
        },
        [file, folders],
    )

    const takeOut = useCallback(() => {
        file(null)
    }, [file])

    return { create, file, folders, takeOut }
}

/**
 * What any menu needs to file creations: the items that go in it, and the dialog
 * that asks for a new name, which goes beside the menu because it outlives it.
 */
export function useFolderItems(props: FilingProps) {
    const { create, file, folders, takeOut } = useFiling(props)
    const [naming, setNaming] = useState(false)

    const startNaming = useCallback(() => {
        setNaming(true)
    }, [])

    const createAndClose = useCallback(
        (name: string) => {
            setNaming(false)
            create(name)
        },
        [create],
    )

    return {
        items: (
            <>
                <FolderList folders={folders} onPick={file} selected={props.selected} />
                <DropdownMenuItem onSelect={startNaming}>New folder</DropdownMenuItem>
                {props.selected.some(({ folder }) => folder !== undefined) ? (
                    <DropdownMenuItem onSelect={takeOut}>Remove from folder</DropdownMenuItem>
                ) : null}
            </>
        ),
        dialog: (
            <NewFolderDialog onCreate={createAndClose} onOpenChange={setNaming} open={naming} />
        ),
    }
}

export function FolderMenu(props: FilingProps) {
    const { dialog, items } = useFolderItems(props)

    return (
        <>
            <DropdownMenu>
                <Tooltip label="Folder">
                    <DropdownMenuTrigger asChild>
                        <Button aria-label="Folder" size="icon-sm" variant="ghost">
                            <Folder aria-hidden />
                        </Button>
                    </DropdownMenuTrigger>
                </Tooltip>
                <DropdownMenuContent className="max-w-72" side="top" sideOffset={14}>
                    {items}
                </DropdownMenuContent>
            </DropdownMenu>
            {dialog}
        </>
    )
}
