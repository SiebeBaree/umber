import type { FormatId } from './formats'
import type { Direction } from './layout'
import type { BoardContent } from './layout-parts'
import type { Shot } from './paint-device'
import { paletteOf, type Look, type Palette, type Pixels, type Tone } from './palette'

/** A launch kit and every way it can change. Nothing in here draws or reads files. */

/** One screenshot and the words that go with it. */
export interface Board extends BoardContent, Shot {
    readonly id: string
    /** The name of the file it came from. */
    readonly name: string
    readonly image: ImageBitmap
    /** An object URL of the file, for its thumbnail. The kit's owner revokes it. */
    readonly url: string
    /** The screenshot at thumbnail size, to read its colours from. */
    readonly pixels: Pixels
}

/** A picture a model made to stand behind the boards. */
export interface Scene extends Shot {
    readonly image: ImageBitmap
    readonly look: Look
}

export type Background = Tone | 'scene'

export type Step = 'screens' | 'directions' | 'boards'

export interface Kit {
    readonly step: Step
    readonly name: string
    readonly boards: readonly Board[]
    readonly palette: Palette
    readonly direction: Direction
    readonly background: Background
    readonly scene: Scene | null
    readonly format: FormatId
}

export const MAX_BOARDS = 8

/** The background each direction is drawn for. */
export const OWN_BACKGROUND: Readonly<Record<Direction, Tone>> = {
    calm: 'mist',
    bold: 'brand',
    close: 'night',
}

export const EMPTY_KIT: Kit = {
    step: 'screens',
    name: '',
    boards: [],
    palette: paletteOf([]),
    direction: 'calm',
    background: OWN_BACKGROUND.calm,
    scene: null,
    format: 'appStore',
}

function withBoards(kit: Kit, boards: readonly Board[]): Kit {
    return { ...kit, boards, palette: paletteOf(boards.map((board) => board.pixels)) }
}

export function added(kit: Kit, boards: readonly Board[]): Kit {
    return withBoards(kit, [...kit.boards, ...boards].slice(0, MAX_BOARDS))
}

export function removed(kit: Kit, id: string): Kit {
    return withBoards(
        kit,
        kit.boards.filter((board) => board.id !== id),
    )
}

/** A headline that was only the app's name follows it. */
export function renamed(kit: Kit, name: string): Kit {
    return {
        ...kit,
        name,
        boards: kit.boards.map((board) =>
            board.headline !== '' && board.headline === kit.name
                ? { ...board, headline: name }
                : board,
        ),
    }
}

/** The first board opens with the app's name, unless somebody has written already. */
export function made(kit: Kit): Kit {
    const blank = kit.boards.every((board) => board.headline === '')

    return {
        ...kit,
        step: 'directions',
        boards: kit.boards.map((board, place) =>
            blank && place === 0 ? { ...board, headline: kit.name.trim() } : board,
        ),
    }
}

export function chosen(kit: Kit, direction: Direction): Kit {
    return { ...kit, step: 'boards', direction, background: OWN_BACKGROUND[direction] }
}

/** A finished scene goes straight behind the boards. A kit erased in the meantime stays empty. */
export function withScene(kit: Kit, scene: Scene): Kit {
    return kit.boards.length === 0 ? kit : { ...kit, scene, background: 'scene' }
}

export function withHeadline(kit: Kit, id: string, headline: string): Kit {
    return {
        ...kit,
        boards: kit.boards.map((board) => (board.id === id ? { ...board, headline } : board)),
    }
}

/** Puts these boards in this order. Boards a format leaves out keep their place. */
export function reordered(kit: Kit, ids: readonly string[]): Kit {
    const places = kit.boards.filter((board) => ids.includes(board.id))
    const sorted = places.toSorted((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))

    return {
        ...kit,
        boards: kit.boards.map((board) => sorted[places.indexOf(board)] ?? board),
    }
}

/** One place left or right in the row on screen, for the arrow keys. */
export function moved(row: readonly string[], id: string, by: -1 | 1): readonly string[] {
    const from = row.indexOf(id)
    const to = Math.min(row.length - 1, Math.max(0, from + by))

    return row.toSpliced(from, 1).toSpliced(to, 0, id)
}

/** The colours the boards are drawn in now. */
export function lookOf({ background, direction, palette, scene }: Kit): Look {
    return background === 'scene'
        ? (scene?.look ?? palette[OWN_BACKGROUND[direction]])
        : palette[background]
}
