import { isTypingTarget, useShortcut, type Shortcut } from '../../lib/use-shortcut'
import { useGalleryView } from '../gallery/gallery-view'
import { useKeyAsk } from '../keys/key-ask-context'
import { useGo, type Where } from '../navigation/where'
import { useNotifications } from '../notifications/notifications-context'

const ESCAPE: Shortcut = { key: 'Escape', whileTyping: true }

/** Escape: one step back at a time, and always the smallest one there is. */
export function useStepBack(where: Where, isFull: boolean, leaveFull: () => void): void {
    const { asked, cancel } = useKeyAsk()
    const { search, selection, setSearch } = useGalleryView()
    const { dismiss, notifications } = useNotifications()
    const notice = notifications.at(-1)
    const go = useGo()
    const atWall = where.page === 'gallery' && where.piece === undefined

    const leave = () => {
        const active = document.activeElement

        if (active instanceof HTMLElement && isTypingTarget(active)) {
            active.blur()
        } else {
            go.back()
        }
    }

    useShortcut(ESCAPE, () => {
        // A notice that leaves by itself is in nobody's way.
        if (notice !== undefined && notice.lifetime === undefined) {
            dismiss(notice.id)
        } else if (isFull) {
            leaveFull()
        } else if (asked !== null) {
            cancel()
        } else if (atWall && selection.ids.length > 0) {
            selection.clear()
        } else if (atWall && search !== '') {
            setSearch('')
        } else if (where.page !== 'new') {
            leave()
        }
    })
}
