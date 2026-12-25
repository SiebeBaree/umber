import { X } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'

import { cn } from '../../lib/cn'
import { useFadeOut } from '../../lib/use-fade-out'
import { useNotifications, type AppNotification } from '../notifications/notifications-context'
import { Still } from '../pictures/still'

/** Takes a notice down when its time is up. A pointer or the focus on it holds the clock. */
function useLifetime(lifetime: number | undefined, onOver: () => void) {
    const [held, setHeld] = useState(false)
    const end = useEffectEvent(onOver)

    useEffect(() => {
        if (lifetime === undefined || held) {
            return
        }

        const timer = setTimeout(() => end(), lifetime)

        return () => clearTimeout(timer)
    }, [held, lifetime])

    const hold = () => setHeld(true)
    const release = () => setHeld(false)

    return { onBlur: release, onFocus: hold, onPointerEnter: hold, onPointerLeave: release }
}

interface NoticeProps {
    readonly notice: AppNotification
    readonly onClose: () => void
}

function Notice({ notice, onClose }: NoticeProps) {
    const { action, body, lifetime, picture, title } = notice
    const holding = useLifetime(lifetime, onClose)
    const button = 'press h-8 shrink-0 rounded-tick px-3 font-semibold hover:bg-white/16'
    const ref = useRef<HTMLDivElement>(null)
    useFadeOut(ref)

    return (
        <div
            className={cn(
                'pointer-events-auto flex min-h-11 max-w-110 animate-rise items-center gap-2 rounded-sheet bg-ink py-1.5 pr-1.5 text-white shadow-lift outline-white',
                picture === undefined ? 'pl-4' : 'pl-1.5',
            )}
            ref={ref}
            {...holding}
        >
            {picture === undefined ? null : (
                <Still className="h-7.5 w-11 rounded-tick object-cover" creation={picture} />
            )}
            <div className={cn('py-1', action === undefined && lifetime !== undefined && 'pr-2.5')}>
                <p className="font-semibold">{title}</p>
                {body === undefined ? null : <p className="text-white/80">{body}</p>}
            </div>
            {action === undefined ? null : (
                <button
                    className={button}
                    onClick={() => {
                        onClose()
                        action.run()
                    }}
                    type="button"
                >
                    {action.label}
                </button>
            )}
            {lifetime === undefined ? (
                <button
                    aria-label={`Dismiss "${title}"`}
                    className={cn(button, 'px-2')}
                    onClick={onClose}
                    type="button"
                >
                    <X aria-hidden size={16} />
                </button>
            ) : null}
        </div>
    )
}

/** What just happened. Only the latest shows, the one before it comes back after. */
export function Toast({ className }: { readonly className: string }) {
    const { dismiss, notifications } = useNotifications()
    const notice = notifications.at(-1)

    return (
        <div
            aria-live="polite"
            className={cn(
                // Under an open panel, which can be what it asks someone to change.
                'pointer-events-none fixed inset-x-6 bottom-0 z-35 flex justify-center transition-[translate] duration-450 ease-settle',
                className,
            )}
        >
            {notice === undefined ? null : (
                <Notice key={notice.id} notice={notice} onClose={() => dismiss(notice.id)} />
            )}
        </div>
    )
}
