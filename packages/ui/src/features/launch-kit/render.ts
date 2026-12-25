import type { MeasureText } from './fit-text'
import type { Sheet } from './formats'
import { lookOf, type Kit } from './kit'
import { layoutBoard } from './layout'
import type { BoardLayout } from './layout-parts'
import { createMeasure, paintBoard } from './paint'
import type { Context } from './paint-device'

/** From a kit to a picture. The page and the zip both go through these two functions. */

interface AppType {
    readonly family: string
    readonly measure: MeasureText
}

let type: AppType | undefined

/** The font the app itself is set in, which the boards borrow. */
export function appType(): AppType {
    if (type === undefined) {
        const family = getComputedStyle(document.body).fontFamily

        type = { family, measure: createMeasure(family) }
    }

    return type
}

function rowOf(kit: Kit, sheet: Sheet) {
    return sheet.row.flatMap((place) => kit.boards[place] ?? [])
}

export function layoutSheet(kit: Kit, sheet: Sheet): BoardLayout {
    return layoutBoard(kit.direction, {
        boards: rowOf(kit, sheet),
        index: sheet.place,
        size: sheet.size,
        measure: appType().measure,
    })
}

export function paintSheet(
    context: Context,
    kit: Kit,
    sheet: Sheet,
    how: {
        readonly layout: BoardLayout
        readonly scale: number
        readonly withoutHeadline?: boolean
    },
) {
    paintBoard(context, {
        ...how,
        shots: rowOf(kit, sheet),
        index: sheet.place,
        look: lookOf(kit),
        scene: kit.background === 'scene' ? kit.scene : null,
        fontFamily: appType().family,
    })
}
