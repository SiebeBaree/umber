import { useShortcut, type Shortcut } from '../../lib/use-shortcut'
import { useGallery } from '../gallery/gallery-context'
import { useGo } from '../navigation/where'
import { useNotifications } from '../notifications/notifications-context'

const NEW: Shortcut = { key: '1', meta: true, whileTyping: true }
const GALLERY: Shortcut = { key: '2', meta: true, whileTyping: true }
const SETTINGS: Shortcut = { key: ',', meta: true, whileTyping: true }
const UNDO: Shortcut = { key: 'z', meta: true }
const UNDO_ON_SCREEN: Shortcut = { ...UNDO, whileEmpty: true }

/** ⌘Z does what the latest notice with an Undo offers, and otherwise takes back the last deletion. */
function useUndo() {
    const { undo } = useGallery()
    const { dismiss, notifications } = useNotifications()
    const offer = notifications.findLast(({ action }) => action?.isUndo)

    useShortcut(offer === undefined ? UNDO : UNDO_ON_SCREEN, () => {
        if (offer === undefined) {
            undo()
        } else {
            dismiss(offer.id)
            offer.action?.run()
        }
    })
}

/** The keys that work on every page. */
export function useNavigationKeys(): void {
    const go = useGo()

    useShortcut(NEW, () => go.to({ page: 'new' }))
    useShortcut(GALLERY, () => go.to({ page: 'gallery' }))
    useShortcut(SETTINGS, () => go.to({ page: 'settings', tab: 'keys' }))
    useUndo()
}
