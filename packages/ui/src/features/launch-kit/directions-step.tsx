import { useCallback, useMemo, type MouseEvent } from 'react'

import { cn } from '../../lib/cn'
import { BoardCanvas } from './board-canvas'
import { isLandscape } from './devices'
import { shownSheets, type Sheet } from './formats'
import { chosen, type Kit } from './kit'
import { useLaunchKit } from './kit-context'
import { DIRECTIONS, type Direction } from './layout'
import { layoutSheet } from './render'

/** Three ways the same screenshots can look, to choose one from. */

const NAMES: Readonly<Record<Direction, string>> = {
    calm: 'Light and calm',
    bold: 'Full colour',
    close: 'Dark and close',
}

/** The largest a preview gets, in pixels of the page. Its canvas is drawn at this size. */
const LARGEST = 544

function PreviewBoard({ kit, sheet }: { readonly kit: Kit; readonly sheet: Sheet }) {
    const { height, width } = sheet.size
    const layout = useMemo(() => layoutSheet(kit, sheet), [kit, sheet])
    const shape = useMemo(() => ({ aspectRatio: width / height }), [height, width])

    return (
        <span
            className={cn(
                'block shrink-0 overflow-hidden rounded-2xl',
                isLandscape(sheet.size) ? 'w-full' : 'h-[min(34rem,58vh)]',
            )}
            style={shape}
        >
            <BoardCanvas
                kit={kit}
                layout={layout}
                scale={LARGEST / Math.max(width, height)}
                sheet={sheet}
            />
        </span>
    )
}

function DirectionButton({ direction }: { readonly direction: Direction }) {
    const { change, kit } = useLaunchKit()
    const preview = useMemo(() => chosen(kit, direction), [direction, kit])
    const { sheets, wide } = useMemo(() => {
        const shown = shownSheets(preview.format, preview.boards)
        const isWide = shown[0] !== undefined && isLandscape(shown[0].size)

        // Next to an upright board the following one stands half in view, because one look
        // runs on into it.
        return { sheets: shown.slice(0, isWide ? 1 : 2), wide: isWide }
    }, [preview])

    const pick = useCallback(
        (event: MouseEvent) => {
            // The second click of a double click on Make lands here, before the looks are seen.
            if (event.detail <= 1) {
                change((current) => chosen(current, direction))
            }
        },
        [change, direction],
    )

    return (
        <button
            aria-label={NAMES[direction]}
            className={cn(
                'flex min-w-0 cursor-pointer items-center gap-2 overflow-hidden rounded-2xl transition-transform duration-200 ease-out hover:-translate-y-1 motion-reduce:transition-none',
                'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent',
                // One upright board alone takes its own width, so the three stay together.
                (sheets.length > 1 || wide) && 'flex-1',
            )}
            onClick={pick}
            type="button"
        >
            {sheets.map((sheet) => (
                <PreviewBoard key={sheet.path} kit={preview} sheet={sheet} />
            ))}
        </button>
    )
}

export function DirectionsStep() {
    return (
        <div className="flex flex-1 flex-col items-center justify-center gap-8 px-6 pb-16">
            <h1 className="text-center text-4xl font-semibold tracking-tight">Pick a look</h1>
            <div className="flex w-full max-w-[76rem] justify-center gap-8">
                {DIRECTIONS.map((direction) => (
                    <DirectionButton direction={direction} key={direction} />
                ))}
            </div>
        </div>
    )
}
