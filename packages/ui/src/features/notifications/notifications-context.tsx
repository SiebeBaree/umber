import { useState, type ReactNode } from 'react'

import { requiredContext } from '../../lib/required-context'
import type { Creation } from '../gallery/records'

/**
 * The app's notices: one or two plain lines, which the bar shows.
 *
 * A notice about something that went wrong stays until it is dismissed: a
 * message about a failed run that vanishes while they were looking elsewhere is
 * worse than no message at all. Only a notice about what the user did a moment
 * ago, like a deletion or a picture that did not fit, says how long it stays.
 */

/** How long a notice stays that is only about what the user just did, in milliseconds. */
export const PASSING_MS = 8000

/** The same for a notice of a word or two that only says that it worked. */
export const BRIEF_MS = 2400

/** The one thing a notice can offer to do about its news. Pressing it closes the notice. */
interface NotificationAction {
    readonly label: string
    readonly run: () => void
    /** It takes back what someone just did, so ⌘Z does the same. */
    readonly isUndo?: true
}

/** The action of a notice about something that can be taken back. */
export function undoWith(run: () => void): NotificationAction {
    return { label: 'Undo', run, isUndo: true }
}

/** What a notice says and offers. */
export interface Notice {
    /** One short line: what happened, in the user's terms. */
    readonly title: string
    /** Why it happened and what to do about it, in plain words. */
    readonly body?: string
    readonly action?: NotificationAction | undefined
    /** Milliseconds until it leaves by itself. Without it, it waits to be dismissed. */
    readonly lifetime?: number
    /** The pictures it is about. The first two are shown beside the words. */
    readonly pictures?: readonly Creation[]
}

export interface AppNotification extends Notice {
    readonly id: string
}

export interface NotificationsApi {
    readonly notifications: readonly AppNotification[]
    /** Returns the notice's id, for whoever has to take it down again. */
    readonly notify: (notice: Notice) => string
    readonly dismiss: (id: string) => void
}

const [NotificationsContext, useNotifications] = requiredContext<NotificationsApi>('notifications')

export { useNotifications }

/**
 * How many notices are kept. Failures do not dismiss themselves, so after a long
 * session with a flaky provider there would be no end to them.
 */
const MAX_KEPT = 4

export function NotificationsProvider({ children }: { readonly children: ReactNode }) {
    const [notifications, setNotifications] = useState<readonly AppNotification[]>([])

    const notify = (notice: Notice) => {
        const id = crypto.randomUUID()
        setNotifications((current) => [
            // One about something else someone did is old news by now, unless it can be taken back.
            ...current
                .filter(({ action, lifetime }) => lifetime === undefined || action?.isUndo)
                .slice(1 - MAX_KEPT),
            { ...notice, id },
        ])

        return id
    }

    const dismiss = (id: string) => {
        setNotifications((current) => current.filter((notification) => notification.id !== id))
    }

    return (
        <NotificationsContext value={{ notifications, notify, dismiss }}>
            {children}
        </NotificationsContext>
    )
}
