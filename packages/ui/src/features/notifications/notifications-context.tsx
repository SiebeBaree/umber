import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

/**
 * The app's notices: short, plain-spoken cards in the top corner.
 *
 * A notice about something that went wrong stays until it is dismissed: a
 * message about a failed run that vanishes while they were looking elsewhere is
 * worse than no message at all. Only a notice about what the user did a moment
 * ago, like a deletion or a picture that did not fit, says how long it stays.
 */

/** How long a notice stays that is only about what the user just did, in milliseconds. */
export const PASSING_MS = 8000

/** The one thing a notice can offer to do about its news. Pressing it closes the notice. */
export interface NotificationAction {
    readonly label: string
    readonly run: () => void
}

interface NotificationOptions {
    readonly action?: NotificationAction
    /** Milliseconds until it leaves by itself. Without it, it waits to be dismissed. */
    readonly lifetime?: number
}

export interface AppNotification extends NotificationOptions {
    readonly id: string
    /** One short line: what happened, in the user's terms. */
    readonly title: string
    /** Why it happened and what to do about it, in plain words. */
    readonly body?: string | null | undefined
}

export interface NotificationsApi {
    readonly notifications: readonly AppNotification[]
    /** Returns the notice's id, for whoever has to take it down again. */
    readonly notify: (title: string, body?: string | null, options?: NotificationOptions) => string
    readonly dismiss: (id: string) => void
}

const NotificationsContext = createContext<NotificationsApi | null>(null)

/**
 * How many notices are kept. Failures do not dismiss themselves, so a long session
 * with a flaky provider would otherwise stack cards down past the bottom of the
 * window; the oldest goes as the newest arrives.
 */
const MAX_KEPT = 4

export function NotificationsProvider({ children }: { readonly children: ReactNode }) {
    const [notifications, setNotifications] = useState<readonly AppNotification[]>([])

    const notify = useCallback(
        (title: string, body?: string | null, options?: NotificationOptions) => {
            const id = crypto.randomUUID()
            setNotifications((current) =>
                [...current, { id, title, body, ...options }].slice(-MAX_KEPT),
            )

            return id
        },
        [],
    )

    const dismiss = useCallback((id: string) => {
        setNotifications((current) => current.filter((notification) => notification.id !== id))
    }, [])

    const value = useMemo<NotificationsApi>(
        () => ({ notifications, notify, dismiss }),
        [notifications, notify, dismiss],
    )

    return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
}

export function useNotifications(): NotificationsApi {
    const api = useContext(NotificationsContext)

    if (api === null) {
        throw new Error('useNotifications must be used inside a NotificationsProvider')
    }

    return api
}
