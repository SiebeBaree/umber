import { X } from 'lucide-react'
import { useEffect, useEffectEvent, useState } from 'react'

import { Button } from '../../components/ui/button'
import { cn } from '../../lib/cn'
import { useLast } from '../../lib/use-last'
import type { Creation } from '../gallery/records'
import { useNotifications, type AppNotification } from '../notifications/notifications-context'
import { Still } from '../pictures/still'

/**
 * What there is to tell, which is only the latest: the one before it comes back
 * after. It goes when its time is up, but not from under the pointer or the focus.
 */
export function useNotice() {
    const { dismiss, notifications } = useNotifications()
    const notice = notifications.at(-1)
    const [pointedAt, setPointedAt] = useState<string>()
    const [focused, setFocused] = useState<string>()
    const { id, lifetime } = notice ?? {}
    // One that went from under the pointer was never left, and does not hold the next.
    const isHeld = pointedAt === id || focused === id
    const end = useEffectEvent(dismiss)

    useEffect(() => {
        if (id === undefined || lifetime === undefined || isHeld) {
            return
        }

        const timer = setTimeout(() => end(id), lifetime)

        return () => clearTimeout(timer)
    }, [id, isHeld, lifetime])

    return {
        notice,
        /** For the element that shows it. */
        holding: {
            onBlur: () => setFocused(undefined),
            onFocus: () => setFocused(id),
            onPointerEnter: () => setPointedAt(id),
            onPointerLeave: () => setPointedAt(undefined),
        },
    }
}

export type Holding = ReturnType<typeof useNotice>['holding']

/** The pictures it is about, as far as they fit. */
function Pictures({ all }: { readonly all: readonly Creation[] }) {
    return (
        <span className="mr-3 -ml-2 flex shrink-0 gap-1">
            {all.slice(0, 2).map((picture) => (
                <Still
                    className="h-7.5 w-11 rounded-tick object-cover"
                    creation={picture}
                    key={picture.id}
                />
            ))}
        </span>
    )
}

interface NoticeProps {
    readonly notice: AppNotification
    readonly holding: Holding
    /** It has the bar to itself. */
    readonly isAlone?: boolean
}

/** What happened, and what can be done about it. */
export function Notice({ holding, isAlone = false, notice }: NoticeProps) {
    const { action, body, id, lifetime, pictures, title } = notice
    const { dismiss } = useNotifications()

    return (
        <div
            className={cn(
                'flex items-center',
                isAlone ? 'min-h-13.5 pr-2.5 pl-5' : 'min-h-9.75 pr-2 pl-4.5',
            )}
            data-notice
            {...holding}
        >
            {pictures === undefined ? null : <Pictures all={pictures} />}
            <div className="mr-2.5 py-2.25">
                <p className="font-semibold">{title}</p>
                {body === undefined ? null : <p className="text-soft">{body}</p>}
            </div>
            {action === undefined ? null : (
                <Button
                    className={
                        isAlone
                            ? 'ml-2.5'
                            : 'h-8 px-2.5 font-semibold text-accent hover:text-accent-strong'
                    }
                    look={isAlone ? 'tonal' : 'quiet'}
                    onClick={() => {
                        dismiss(id)
                        action.run()
                    }}
                >
                    {action.label}
                </Button>
            )}
            {lifetime === undefined ? (
                <Button
                    aria-label={`Dismiss "${title}"`}
                    className="size-8"
                    look="icon"
                    onClick={() => dismiss(id)}
                >
                    <X aria-hidden size={16} />
                </Button>
            ) : null}
        </div>
    )
}

interface TabProps {
    /** Without one the tab is in the bar. */
    readonly notice: AppNotification | undefined
    readonly holding: Holding
    /** The edge of the bar it grows out of. */
    readonly side: 'above' | 'below'
}

/** It is cut off at the edge of the bar. The narrowest bar has room for either width, see `Bar`. */
function Tab({ holding, notice, side }: TabProps) {
    const last = useLast<AppNotification | null>(notice ?? null, null)
    const isOpen = notice !== undefined
    const isAbove = side === 'above'

    return (
        <div
            className={cn(
                'pointer-events-none absolute inset-x-0 flex justify-center',
                isAbove
                    ? 'bottom-full -mb-px [clip-path:inset(-200px_17px_0)]'
                    : 'top-full -mt-px [clip-path:inset(0_17px_-200px)]',
            )}
        >
            <div
                className={cn(
                    'pointer-events-auto transition-[translate,visibility]',
                    last?.body === undefined ? 'max-w-86' : 'max-w-110',
                    isAbove ? 'tab-above pt-0.75' : 'tab-below pb-0.75',
                    isOpen ? 'duration-500 ease-spring' : 'duration-250 ease-settle',
                    !isOpen && ['invisible', isAbove ? 'translate-y-full' : '-translate-y-full'],
                )}
                inert={!isOpen}
            >
                {last === null ? null : (
                    <div className="animate-appear [animation-delay:0.15s]" key={last.id}>
                        <Notice holding={holding} notice={last} />
                    </div>
                )}
            </div>
        </div>
    )
}

/**
 * The bar grows a tab with the news and pulls it back in: on its upper edge, or on
 * its lower one where the title of the page is right above it.
 */
export function NoticeTabs({ holding, notice, side }: TabProps) {
    return (
        <>
            <Tab holding={holding} notice={side === 'above' ? notice : undefined} side="above" />
            <Tab holding={holding} notice={side === 'below' ? notice : undefined} side="below" />
        </>
    )
}

/** Reads it out loud. This is apart from the bar, which can be out of reach just then. */
export function SpokenNotice() {
    const { notifications } = useNotifications()
    const { body, title } = notifications.at(-1) ?? {}

    return (
        <output className="sr-only">
            {title} {body}
        </output>
    )
}
