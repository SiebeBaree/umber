import { Download, Folder, ImagePlus, Trash2, Undo2, X, type LucideIcon } from 'lucide-react'
import { useState, type ComponentProps } from 'react'

import { Button, IconButton } from '../../components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover'
import { countOf } from '../../lib/picture-count'
import { useCreate } from '../create/create-context'
import { DeleteForGood } from '../gallery/delete-for-good'
import { FolderList } from '../gallery/folder-list'
import { useGallery } from '../gallery/gallery-context'
import { useGalleryView } from '../gallery/gallery-view'
import { usePictureActions } from '../pictures/use-picture-actions'

interface ActProps extends ComponentProps<'button'> {
    readonly icon: LucideIcon
    readonly label: string
}

function Act({ icon: Icon, label, ...rest }: ActProps) {
    return (
        <Button className="h-9.5" look="quiet" {...rest}>
            <Icon aria-hidden size={17} />
            {label}
        </Button>
    )
}

function InFolder() {
    const { selected, selection } = useGalleryView()
    const [isOpen, setOpen] = useState(false)

    return (
        <Popover onOpenChange={setOpen} open={isOpen}>
            <PopoverTrigger asChild>
                <Act icon={Folder} label="Folder" />
            </PopoverTrigger>
            <PopoverContent align="start" alignOffset={-8} side="top" sideOffset={16}>
                <FolderList
                    creations={selected}
                    onFiled={() => {
                        setOpen(false)
                        selection.clear()
                    }}
                />
            </PopoverContent>
        </Popover>
    )
}

/** Asks where to. What is not saved stays selected, also when someone changes their mind there. */
function Save() {
    const { selected, selection } = useGalleryView()
    const { save } = usePictureActions()
    const [isSaving, setSaving] = useState(false)

    const saveSelected = async () => {
        setSaving(true)
        const left = await save(selected)
        setSaving(false)
        selection.replace(left.map(({ id }) => id))
    }

    return (
        <Act disabled={isSaving} icon={Download} label="Save" onClick={() => void saveSelected()} />
    )
}

/** What can be done with every selected picture at once. */
export function SelectionBar() {
    const { selected, selection, tab } = useGalleryView()
    const { putBack, remove } = useGallery()
    const { take } = useCreate()
    const { clear, ids } = selection

    /** Whatever happens to the selection is also the end of it. */
    const andClear = (act: () => void) => () => {
        act()
        clear()
    }

    return (
        <div className="flex h-13.5 translate-x-(--dx) items-center px-2">
            <span className="px-2.5 font-semibold whitespace-nowrap tabular-nums">
                {countOf(selected)}
            </span>
            {tab === 'deleted' ? (
                <>
                    <Act icon={Undo2} label="Put back" onClick={andClear(() => putBack(ids))} />
                    <DeleteForGood creations={selected} onDeleted={clear}>
                        <Act icon={Trash2} label="Delete for good" />
                    </DeleteForGood>
                </>
            ) : (
                <>
                    <Act icon={ImagePlus} label="Use" onClick={andClear(() => take(selected))} />
                    <InFolder />
                    <Save />
                    <Act
                        data-keys="⌫"
                        data-tip="Delete"
                        icon={Trash2}
                        label="Delete"
                        onClick={andClear(() => remove(ids))}
                    />
                </>
            )}
            <IconButton className="size-9.5" icon={X} label="Clear" onClick={clear} />
        </div>
    )
}
