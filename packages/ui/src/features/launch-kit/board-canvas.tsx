import { useLayoutEffect, useRef } from 'react'

import type { Sheet } from './formats'
import type { Kit } from './kit'
import type { BoardLayout } from './layout-parts'
import { paintSheet } from './render'

export interface BoardCanvasProps {
    readonly kit: Kit
    readonly sheet: Sheet
    readonly layout: BoardLayout
    /** Pixels of the page per pixel of the finished picture. */
    readonly scale: number
    readonly withoutHeadline?: boolean
}

/** One board at the size of the page, sharp on any screen. */
export function BoardCanvas({
    kit,
    layout,
    scale,
    sheet,
    withoutHeadline = false,
}: BoardCanvasProps) {
    const ref = useRef<HTMLCanvasElement>(null)

    // Before the browser paints, so a board is never seen empty.
    useLayoutEffect(() => {
        const canvas = ref.current
        const context = canvas?.getContext('2d') ?? null

        if (canvas === null || context === null) {
            return
        }

        const sharp = scale * devicePixelRatio

        canvas.width = Math.round(sheet.size.width * sharp)
        canvas.height = Math.round(sheet.size.height * sharp)
        paintSheet(context, kit, sheet, { layout, scale: sharp, withoutHeadline })
    }, [kit, layout, scale, sheet, withoutHeadline])

    return <canvas aria-hidden className="pointer-events-none block size-full" ref={ref} />
}
