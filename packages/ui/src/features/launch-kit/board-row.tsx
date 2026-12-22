import { Reorder } from 'motion/react'
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'

import { BoardTile, HeroTile } from './board-tile'
import { shownSheets } from './formats'
import { moved, reordered } from './kit'
import { useLaunchKit } from './kit-context'

function useHeight(ref: RefObject<HTMLElement | null>): number {
    const [height, setHeight] = useState(0)

    useLayoutEffect(() => {
        const element = ref.current

        if (element === null) {
            return
        }

        const measure = () => {
            setHeight(element.clientHeight)
        }
        const observer = new ResizeObserver(measure)

        measure()
        observer.observe(element)

        return () => {
            observer.disconnect()
        }
    }, [ref])

    return height
}

/** What the format shows, each picture with the board that is on it. */
function useShown() {
    const { kit } = useLaunchKit()

    return useMemo(() => {
        const shown = shownSheets(kit.format, kit.boards).flatMap((sheet) => {
            const board = kit.boards[sheet.row[sheet.place] ?? -1]

            return board === undefined ? [] : [{ board, sheet }]
        })
        const boards = shown.filter(({ sheet }) => !sheet.hero)

        return {
            heroes: shown.filter(({ sheet }) => sheet.hero),
            boards,
            ids: boards.map(({ board }) => board.id),
        }
    }, [kit.boards, kit.format])
}

/** The boards of one format side by side, to scroll, drag and write on. */
export function BoardRow() {
    const { change } = useLaunchKit()
    const stage = useRef<HTMLDivElement>(null)
    const room = useHeight(stage)
    const { boards, heroes, ids } = useShown()

    const reorder = useCallback(
        (next: readonly string[]) => {
            change((current) => reordered(current, next))
        },
        [change],
    )
    const move = useCallback(
        (id: string, by: -1 | 1) => {
            reorder(moved(ids, id, by))
        },
        [ids, reorder],
    )

    return (
        <div className="min-h-0 flex-1 overflow-x-auto overflow-y-hidden" ref={stage}>
            {room === 0 ? null : (
                <div className="mx-auto flex h-full w-max items-center gap-4 px-6">
                    {heroes.map((hero) => (
                        <HeroTile key={hero.sheet.path} room={room} {...hero} />
                    ))}
                    <Reorder.Group
                        aria-label="Boards"
                        as="ul"
                        axis="x"
                        className="flex items-center gap-4"
                        onReorder={reorder}
                        values={ids}
                    >
                        {boards.map((shown) => (
                            <BoardTile key={shown.board.id} onMove={move} room={room} {...shown} />
                        ))}
                    </Reorder.Group>
                </div>
            )}
        </div>
    )
}
