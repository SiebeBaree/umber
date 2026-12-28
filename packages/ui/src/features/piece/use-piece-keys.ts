import { useShortcut, type Shortcut } from '../../lib/use-shortcut'
import type { Creation } from '../gallery/records'
import { usePictureActions } from '../pictures/use-picture-actions'
import { usePicks } from '../run/use-picks'
import type { Piece } from './use-piece'

export const PREVIOUS: Shortcut = { key: 'ArrowLeft', repeats: true }
export const NEXT: Shortcut = { key: 'ArrowRight', repeats: true }
const OLDER: Shortcut = { key: 'ArrowUp' }
const NEWER: Shortcut = { key: 'ArrowDown' }
const FILL: Shortcut = { key: ' ' }
const LIKE: Shortcut = { key: 'd', meta: true, whileTyping: true }
const DELETE: Shortcut = { key: 'Backspace' }

interface Filling {
    readonly isFull: boolean
    readonly onFill: () => void
}

/** What the keys do while a picture is open. */
export function usePieceKeys(creation: Creation, piece: Piece, { isFull, onFill }: Filling) {
    const { like } = usePictureActions()
    const { remove, show, siblings, turn, walk } = piece

    useShortcut(PREVIOUS, () => walk(-1))
    useShortcut(NEXT, () => walk(1))
    useShortcut(OLDER, () => turn(-1))
    useShortcut(NEWER, () => turn(1))
    usePicks((at) => show(siblings[at]?.creation))
    useShortcut(FILL, onFill)
    useShortcut(LIKE, () => like(creation))
    // In the whole window there is nothing that says what would be deleted.
    useShortcut(DELETE, remove, !isFull)
}
