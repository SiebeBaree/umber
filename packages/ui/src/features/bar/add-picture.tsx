import { ImagePlus } from 'lucide-react'
import { useRef, useState } from 'react'

import { IconButton } from '../../components/ui/button'
import {
    Popover,
    PopoverContent,
    PopoverRow,
    PopoverTrigger,
    type PanelStand,
} from '../../components/ui/popover'
import { Tabs } from '../../components/ui/tabs'
import { intakeSlot, slotsFor, type AssetSlot } from '../create/asset-fit'
import { PICTURE_TYPES } from '../create/readable-by'
import type { ComposerAssets } from '../create/use-composer-assets'
import { useGallery } from '../gallery/gallery-context'
import { fileOf } from '../pictures/files'
import { Still } from '../pictures/still'
import { SLOT_NAMES } from './attached'

/** How many older pictures are offered: three rows of four. */
const OLDER = 12

interface OlderProps {
    readonly onAdd: (files: readonly File[]) => void
}

/** The ones that were made last. */
function Older({ onAdd }: OlderProps) {
    const { kept } = useGallery()
    const pictures = kept.filter(({ kind }) => kind === 'image').slice(0, OLDER)

    return pictures.length === 0 ? null : (
        <div className="grid min-h-0 scroll-column grid-cols-[repeat(4,82px)] gap-2 p-1 pb-2">
            {pictures.map((creation) => (
                <button
                    aria-label={`Use "${creation.prompt}"`}
                    className="press h-15.5 overflow-clip rounded-control hover:scale-104"
                    key={creation.id}
                    onClick={() => onAdd([fileOf(creation)])}
                    type="button"
                >
                    <Still className="size-full object-cover" creation={creation} />
                </button>
            ))}
        </div>
    )
}

interface ChooseFileProps extends OlderProps {
    readonly multiple: boolean
}

function ChooseFile({ multiple, onAdd }: ChooseFileProps) {
    const input = useRef<HTMLInputElement>(null)

    return (
        <>
            <PopoverRow className="shrink-0" onClick={() => input.current?.click()}>
                <ImagePlus aria-hidden className="text-soft" size={18} />
                Choose a file
            </PopoverRow>
            <input
                accept={PICTURE_TYPES.join(',')}
                aria-label="Choose a file"
                className="hidden"
                multiple={multiple}
                onChange={({ target }) => {
                    onAdd([...(target.files ?? [])])
                    target.value = ''
                }}
                ref={input}
                type="file"
            />
        </>
    )
}

interface AddPictureProps {
    readonly assets: ComposerAssets
    readonly panel: PanelStand
}

/** Adds a picture to work from: one that was made before, or a file. */
export function AddPicture({ assets: { add, room }, panel }: AddPictureProps) {
    const [isOpen, setOpen] = useState(false)
    const [wanted, setWanted] = useState<AssetSlot | null>(null)
    const slots = slotsFor(room)
    const slot = slots.find((each) => each === wanted) ?? intakeSlot(room)

    if (slot === null) {
        return null
    }

    const onAdd = (files: readonly File[]) => {
        setOpen(false)
        add(files, slot)
    }

    return (
        <Popover onOpenChange={setOpen} open={isOpen}>
            <PopoverTrigger asChild>
                <IconButton
                    className="size-9.5 rounded-tile"
                    icon={ImagePlus}
                    iconSize={19}
                    label="Add a picture"
                />
            </PopoverTrigger>
            <PopoverContent align="start" className="flex flex-col" {...panel}>
                {slots.length > 1 ? (
                    <Tabs
                        className="shrink-0 pb-2"
                        label="What the picture is for"
                        onChange={setWanted}
                        tabs={slots.map((value) => ({ value, label: SLOT_NAMES[value] }))}
                        value={slot}
                    />
                ) : null}
                <Older onAdd={onAdd} />
                <ChooseFile
                    multiple={slot === 'reference' && room.maxReferences > 1}
                    onAdd={onAdd}
                />
            </PopoverContent>
        </Popover>
    )
}
