import { Reorder, useReducedMotion, type Transition } from 'motion/react'
import { useCallback, useMemo, useRef, type KeyboardEvent, type MouseEvent } from 'react'

import { cn } from '../../lib/cn'
import { BoardFace } from './board-face'
import type { Sheet } from './formats'
import type { Board } from './kit'

/** One picture in the row: a board that can be moved, or the single picture some formats ask for. */

const TILE_CLASSES =
    'group relative shrink-0 overflow-hidden rounded-2xl shadow-[0_16px_40px_-24px_var(--umber-glass-shadow)]'

const GLIDE: Transition = { type: 'spring', stiffness: 420, damping: 40, mass: 0.8 }
const INSTANT: Transition = { duration: 0 }

/** A wide board gets this much width for every pixel of height the row has. */
const WIDEST = 1.1

export interface TileProps {
    readonly board: Board
    readonly sheet: Sheet
    /** The height of the row, in pixels of the page. */
    readonly room: number
}

/** The size of a picture on the page, and its pixels of the page per pixel of its own. */
function useFit({ size }: Sheet, room: number) {
    const scale = Math.min(room / size.height, (room * WIDEST) / size.width)
    const box = useMemo(
        () => ({ width: size.width * scale, height: size.height * scale }),
        [scale, size],
    )

    return { box, scale }
}

/** Shows the first board and has no place of its own to move from. */
export function HeroTile({ board, room, sheet }: TileProps) {
    const { box, scale } = useFit(sheet, room)

    return (
        <div className={TILE_CLASSES} style={box}>
            <BoardFace board={board} scale={scale} sheet={sheet} />
        </div>
    )
}

/** A drag that ends over the headline also clicks it. That click is not meant for it. */
function useDragWithoutClick() {
    const dragged = useRef(false)

    const onDragStart = useCallback(() => {
        dragged.current = true
    }, [])
    const onPointerDownCapture = useCallback(() => {
        dragged.current = false
    }, [])
    const onClickCapture = useCallback((event: MouseEvent) => {
        if (dragged.current) {
            event.stopPropagation()
            dragged.current = false
        }
    }, [])

    return { onDragStart, onPointerDownCapture, onClickCapture }
}

export interface BoardTileProps extends TileProps {
    readonly onMove: (id: string, by: -1 | 1) => void
}

/** Moves by dragging it, or with the arrow keys while its headline has the focus. */
export function BoardTile({ board, onMove, room, sheet }: BoardTileProps) {
    const reducedMotion = useReducedMotion() === true
    const drag = useDragWithoutClick()
    const { box, scale } = useFit(sheet, room)

    const moveWithArrows = useCallback(
        (event: KeyboardEvent) => {
            // Inside the field the arrows belong to the text.
            if (event.target instanceof HTMLTextAreaElement) {
                return
            }

            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.preventDefault()
                onMove(board.id, event.key === 'ArrowLeft' ? -1 : 1)
            }
        },
        [board.id, onMove],
    )

    return (
        <Reorder.Item
            className={cn(
                TILE_CLASSES,
                // Lifted off the row while it is held, or two boards of one colour run together.
                'cursor-grab transition-shadow duration-200 active:cursor-grabbing active:shadow-[0_24px_64px_-12px_rgb(28_35_51/0.5)]',
            )}
            onKeyDown={moveWithArrows}
            style={box}
            transition={reducedMotion ? INSTANT : GLIDE}
            value={board.id}
            {...drag}
        >
            <BoardFace board={board} scale={scale} sheet={sheet} />
        </Reorder.Item>
    )
}
