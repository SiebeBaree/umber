import { Copy, Download } from 'lucide-react'
import { useState } from 'react'

import { cn } from '../../lib/cn'
import type { Creation } from '../gallery/records'
import type { Slot } from '../gallery/slots'
import { Frame } from '../pictures/frame'
import { OpenButton } from '../pictures/open-button'
import { Photo } from '../pictures/photo'
import { LikeButton, TileActions, TileButton } from '../pictures/tile-actions'
import { usePictureActions } from '../pictures/use-picture-actions'
import type { Launch } from '../pictures/use-place-of-picture'
import { Waiting } from '../pictures/waiting'

/** How high a new picture is when it leaves the bar, and how long the next one waits. */
const LAUNCH_HEIGHT = 60
const STAGGER = 0.045

/** From the middle of the bar, which is where it was asked for. */
function launchFrom(at: number, ratio: number): Launch | undefined {
    const bar = document.querySelector('[data-bar]')?.getBoundingClientRect()

    return (
        bar && {
            spot: {
                x: bar.x + (bar.width - LAUNCH_HEIGHT * ratio) / 2,
                y: bar.y + (bar.height - LAUNCH_HEIGHT) / 2,
                width: LAUNCH_HEIGHT * ratio,
            },
            delay: at * STAGGER,
        }
    )
}

function Actions({ creation }: { readonly creation: Creation }) {
    const { copy, save } = usePictureActions()

    return (
        <TileActions>
            <LikeButton className="size-8" creation={creation} iconSize={16} />
            {creation.kind === 'image' ? (
                <TileButton icon={Copy} label="Copy" onClick={() => copy(creation)} />
            ) : null}
            <TileButton icon={Download} label="Save" onClick={() => void save([creation])} />
        </TileActions>
    )
}

interface RunTileProps {
    readonly slot: Slot
    readonly at: number
    readonly onOpen: (id: string) => void
    /** With others beside it there is no room for a shadow. */
    readonly isAlone: boolean
}

/** One picture of a run, or the place where it is waited for. */
export function RunTile({ at, isAlone, onOpen, slot }: RunTileProps) {
    const [launch] = useState(() => (slot.job ? launchFrom(at, slot.ratio) : undefined))
    const { creation, job, key } = slot

    return (
        <>
            <Frame
                className={cn(isAlone && 'shadow-picture')}
                id={creation?.id ?? key}
                launch={launch}
                level="wall"
            >
                {job ? (
                    <Waiting job={job} />
                ) : (
                    <Photo creation={creation} isSharp key={creation.id} turn={at} />
                )}
            </Frame>
            {creation ? (
                <>
                    <OpenButton about={creation.prompt} onClick={() => onOpen(creation.id)} />
                    <Actions creation={creation} />
                </>
            ) : null}
        </>
    )
}
