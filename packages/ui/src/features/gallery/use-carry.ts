import { bump } from '../../lib/bump'
import { useDropTargets, type DropTarget } from './drop-targets'
import type { Follower } from './follow-pointer'
import { useGalleryView } from './gallery-view'
import { hold } from './hold'
import { overlaps } from './justify'

/** Carries a picture, with whatever is selected along with it, to something that takes pictures. */
export function useCarry() {
    const { selected, selection, shown } = useGalleryView()
    const findTargets = useDropTargets()

    return (picture: HTMLElement, id: string): Follower => {
        const pictures = selection.has(id) ? selected : shown.filter((each) => each.id === id)
        const targets = findTargets()
        const held = hold(picture, pictures.length)
        let over: DropTarget | undefined

        const leave = () => {
            if (over !== undefined) {
                delete over.element.dataset.over
            }
        }

        return {
            move: ({ clientX: x, clientY: y }) => {
                leave()
                over = targets.find(({ place }) => overlaps(place, { x, y, width: 0, height: 0 }))

                if (over !== undefined) {
                    over.element.dataset.over = ''
                }

                held.carry({ x, y }, over !== undefined)
            },
            end: (isDropped) => {
                leave()

                if (!isDropped || over === undefined) {
                    void held.giveBack()

                    return
                }

                void held.dropInto(over.element)
                bump(over.element)
                selection.clear()
                over.take(pictures)
            },
        }
    }
}
