import type { Box } from '../../lib/use-size'
import { useCreate } from '../create/create-context'
import { BRIEF_MS, useNotifications } from '../notifications/notifications-context'
import { useFiling } from './folders'
import { useGallery } from './gallery-context'
import { useGalleryTabs } from './gallery-tabs'
import { folderOf, useGalleryView, type GalleryTab } from './gallery-view'
import type { Creation } from './records'
import { useGalleryWrites } from './use-gallery-writes'

/** How far around it still counts as on it, sideways and up and down. */
const AROUND_BAR = { x: 16, y: 24 }
const AROUND_TAB = { x: 3, y: 12 }

/** Something pictures can be dropped on. */
export interface DropTarget {
    readonly element: HTMLElement
    readonly place: Box
    readonly take: (pictures: readonly Creation[]) => void
}

function targetOf(
    selector: string,
    around: typeof AROUND_BAR,
    take: DropTarget['take'],
): readonly DropTarget[] {
    const element = document.querySelector<HTMLElement>(selector)

    if (element === null) {
        return []
    }

    const { height, width, x, y } = element.getBoundingClientRect()
    const place = {
        x: x - around.x,
        y: y - around.y,
        width: width + 2 * around.x,
        height: height + 2 * around.y,
    }

    return [{ element, place, take }]
}

/** Finds everything on the page that takes pictures: the bar, and every other tab but All. */
export function useDropTargets(): () => readonly DropTarget[] {
    const { tab: here } = useGalleryView()
    const { remove } = useGallery()
    const { patch } = useGalleryWrites()
    const { notify } = useNotifications()
    const { take } = useCreate()
    const tabs = useGalleryTabs()
    const file = useFiling()

    const moveTo = async (tab: GalleryTab, ids: readonly string[]) => {
        if (tab === 'deleted') {
            remove(ids)
        } else if (tab !== 'favourites') {
            await file(ids, folderOf(tab))
        } else if (await patch(ids, { favorite: true })) {
            notify({ title: 'Added to Favourites', lifetime: BRIEF_MS })
        }
    }

    return () => [
        ...targetOf('[data-bar]', AROUND_BAR, take),
        ...tabs
            .filter(({ value }) => value !== 'all' && value !== here)
            .flatMap(({ value }) =>
                targetOf(`[data-tab="${CSS.escape(value)}"]`, AROUND_TAB, (pictures) => {
                    void moveTo(
                        value,
                        pictures.map(({ id }) => id),
                    )
                }),
            ),
    ]
}
