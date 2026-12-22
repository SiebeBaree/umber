import { useCallback, useMemo } from 'react'

import { withoutShot, type ShotSet } from './template-set'
import type { SetState } from './use-set-state'

/** Everything that touches one shot's prompt or sends it off to render. The same in every template. */
export function useShotEditing<Set extends ShotSet>(
    { change, changeShot }: SetState<Set>,
    enqueue: (ids: readonly string[]) => void,
) {
    const editScene = useCallback(
        (id: string, scene: string) => {
            changeShot(id, (shot) => ({ ...shot, scene }))
        },
        [changeShot],
    )

    const startEditing = useCallback(
        (id: string) => {
            changeShot(id, (shot) => ({ ...shot, editing: true }))
        },
        [changeShot],
    )

    // Back to the photo, and to the text it was made from.
    const cancelEditing = useCallback(
        (id: string) => {
            changeShot(id, (shot) =>
                shot.photo === null
                    ? shot
                    : { ...shot, editing: false, card: shot.photo.card, scene: shot.photo.scene },
            )
        },
        [changeShot],
    )

    const remove = useCallback(
        (id: string) => {
            change((current) => withoutShot(current, id))
        },
        [change],
    )

    const redo = useCallback(
        (id: string) => {
            enqueue([id])
        },
        [enqueue],
    )

    return useMemo(
        () => ({ editScene, startEditing, cancelEditing, remove, redo }),
        [editScene, startEditing, cancelEditing, remove, redo],
    )
}

export type ShotEditing = ReturnType<typeof useShotEditing>
