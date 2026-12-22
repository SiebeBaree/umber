import { useCallback, useMemo, useState } from 'react'

import { BoardCanvas } from './board-canvas'
import type { Sheet } from './formats'
import { HeadlineButton } from './headline-button'
import { HeadlineField, PLACEHOLDER } from './headline-field'
import { lookOf, withHeadline, type Board } from './kit'
import { useLaunchKit } from './kit-context'
import { layoutSheet } from './render'

/**
 * The headline while it is being written. It stays out of the kit until it is
 * done, so that a key redraws this one board and not the whole row.
 */
function useDraft({ headline, id }: Board) {
    const { change } = useLaunchKit()
    const [draft, setDraft] = useState<string | null>(null)
    const [closedByKey, setClosedByKey] = useState(false)

    const open = useCallback(() => {
        setDraft(headline)
    }, [headline])

    const close = useCallback(
        (byKey: boolean) => {
            setDraft(null)
            setClosedByKey(byKey)

            if (draft !== null) {
                change((current) => withHeadline(current, id, draft.trim()))
            }
        },
        [change, draft, id],
    )

    return { draft, setDraft, open, close, closedByKey }
}

export interface BoardFaceProps {
    readonly board: Board
    readonly sheet: Sheet
    /** Pixels of the page per pixel of the finished picture. */
    readonly scale: number
}

/** A board, with its headline there to be clicked and written in place. */
export function BoardFace({ board, scale, sheet }: BoardFaceProps) {
    const { kit } = useLaunchKit()
    const { close, closedByKey, draft, open, setDraft } = useDraft(board)

    const written = useMemo(
        () => (draft === null ? kit : withHeadline(kit, board.id, draft)),
        [board.id, draft, kit],
    )
    const layout = useMemo(() => layoutSheet(written, sheet), [sheet, written])
    // An empty field still needs a place and a size, which it gets from its placeholder.
    const field = useMemo(
        () =>
            layout.headline ??
            layoutSheet(withHeadline(kit, board.id, PLACEHOLDER), sheet).headline,
        [board.id, kit, layout, sheet],
    )

    return (
        <>
            <BoardCanvas
                kit={kit}
                layout={layout}
                scale={scale}
                sheet={sheet}
                withoutHeadline={draft !== null}
            />

            {draft !== null && field !== null ? (
                <HeadlineField
                    colour={lookOf(kit).ink}
                    onChange={setDraft}
                    onDone={close}
                    placed={field}
                    scale={scale}
                    value={draft}
                />
            ) : (
                <HeadlineButton
                    focused={closedByKey}
                    headline={board.headline}
                    onEdit={open}
                    placed={layout.headline}
                    scale={scale}
                />
            )}
        </>
    )
}
