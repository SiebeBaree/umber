import { useEffect, useRef, useState, type RefObject } from 'react'

import { cn } from '../../lib/cn'
import { useFadeOut } from '../../lib/use-fade-out'
import { useLast } from '../../lib/use-last'
import { useGalleryView } from '../gallery/gallery-view'
import type { Creation } from '../gallery/records'
import type { Where } from '../navigation/where'
import type { AppNotification } from '../notifications/notifications-context'
import { CreateBar } from './create-bar'
import { Notice, NoticeTabs, useNotice, type Holding } from './notice'
import { PieceBar } from './piece-bar'
import { SearchBar } from './search-bar'
import { SelectionBar } from './selection-bar'
import { useSpringBox, type Stand } from './use-spring-box'
import { useTypeAnywhere } from './use-type-anywhere'

interface BarProps {
    readonly where: Where
    /** The open one. */
    readonly creation: Creation | undefined
    readonly picture: RefObject<HTMLElement | null>
    /** Out of the way of a picture that fills the window. */
    readonly hidden: boolean
}

/** What the bar is for. */
type Use =
    | { readonly kind: 'create'; readonly isBig: boolean }
    | { readonly kind: 'piece'; readonly creation: Creation }
    | { readonly kind: 'search' }
    | { readonly kind: 'selection' }
    | { readonly kind: 'notice'; readonly notice: AppNotification; readonly holding: Holding }

const WIDTHS = {
    create: 'w-[min(780px,100vw-2rem)]',
    piece: 'w-[min(780px,100vw-2rem)]',
    search: 'w-100',
    selection: 'w-max',
    notice: 'w-max max-w-130',
} as const

const BIG = 'w-[min(720px,100vw-2rem)]'

const NEW: Where = { page: 'new' }

function purposeOf(where: Where, creation: Creation | null, isSelecting: boolean): Use {
    if (where.page === 'gallery' || where.page === 'run') {
        if (where.piece !== undefined && creation !== null) {
            return { kind: 'piece', creation }
        }

        if (where.page === 'gallery') {
            return { kind: isSelecting ? 'selection' : 'search' }
        }
    }

    return { kind: 'create', isBig: where.page === 'new' }
}

/** Someone who comes to New came to type. Anywhere else the keys are for the pictures. */
function useFocus(
    box: RefObject<HTMLElement | null>,
    prompt: RefObject<HTMLTextAreaElement | null>,
    where: Where,
) {
    useEffect(() => {
        const active = document.activeElement

        if (where.page === 'new') {
            prompt.current?.focus({ preventScroll: true })
        } else if (active instanceof HTMLElement && box.current?.contains(active) === true) {
            active.blur()
        }
    }, [box, prompt, where])
}

/**
 * What the bar is doing. Where nobody needs it, it is out of sight, and only comes
 * up when there is something to tell. It keeps what was in it for on its way out.
 */
function useUse({ creation, hidden, where }: Omit<BarProps, 'picture'>) {
    const { selection } = useGalleryView()
    const { holding, notice } = useNotice()
    const [alone, setAlone] = useState<AppNotification | null>(null)
    const isIdle =
        where.page === 'settings' ||
        (where.page !== 'new' && where.piece !== undefined && creation === undefined)
    const at = useLast(isIdle ? null : where, NEW)
    const open = useLast<Creation | null>(creation ?? null, null)
    const isOff = isIdle || hidden
    const told = isOff ? (notice ?? alone) : null

    if (told !== alone) {
        setAlone(told)
    }

    const use: Use =
        told === null
            ? purposeOf(at, open, selection.ids.length > 0)
            : { kind: 'notice', notice: told, holding }

    return {
        use,
        isOff,
        isAway: isOff && notice === undefined,
        /** What it tells while it goes on with something else. */
        aside: isOff ? undefined : notice,
        holding,
    }
}

interface ContentProps {
    readonly use: Use
    readonly prompt: RefObject<HTMLTextAreaElement | null>
    readonly picture: RefObject<HTMLElement | null>
    readonly isAway: boolean
}

function Inside({ isAway, picture, prompt, use }: ContentProps) {
    switch (use.kind) {
        case 'create': {
            return <CreateBar field={prompt} isAway={isAway} isBig={use.isBig} />
        }
        case 'piece': {
            return (
                <PieceBar
                    creation={use.creation}
                    field={prompt}
                    isAway={isAway}
                    key={use.creation.id}
                    picture={picture}
                />
            )
        }
        case 'search': {
            return <SearchBar />
        }
        case 'selection': {
            return <SelectionBar />
        }
        case 'notice': {
            return <Notice holding={use.holding} isAlone notice={use.notice} />
        }
    }
}

/** What is in the bar. It waits for the bar to open, and for what was in it to go. */
function Content(props: ContentProps) {
    const ref = useRef<HTMLDivElement>(null)
    useFadeOut(ref)

    return (
        <div className="animate-appear [animation-delay:0.1s]" ref={ref}>
            <Inside {...props} />
        </div>
    )
}

/**
 * The one place to type and to act: big in the middle of New, low at the bottom
 * of everything else. It is the same bar all along, so it moves from the one to
 * the other instead of being swapped. It also tells what happened, see `NoticeTabs`.
 */
export function Bar({ creation, hidden, picture, where }: BarProps) {
    const prompt = useRef<HTMLTextAreaElement>(null)
    const { aside, holding, isAway, isOff, use } = useUse({ creation, hidden, where })
    const isBig = use.kind === 'create' && use.isBig
    const isTold = use.kind === 'notice'
    const holds = isTold ? use.notice.id : use.kind
    const stand: Stand = isBig ? 'centre' : 'bottom'
    const { boxRef, contentRef } = useSpringBox(isAway ? 'away' : stand, holds)

    useFocus(boxRef, prompt, where)
    useTypeAnywhere(boxRef, !isOff)

    return (
        <div
            className={cn(
                'fixed bottom-0 left-0 bg-white shadow-lift will-change-transform',
                'inset-ring-accent transition-[border-radius] duration-300 has-data-over:inset-ring-3 data-over:inset-ring-3',
                isBig ? 'rounded-big' : 'rounded-bar',
                // By itself it is also in front of a picture that fills the window.
                isTold ? 'z-35' : 'z-20',
            )}
            data-bar
            inert={isAway}
            ref={boxRef}
        >
            <div className="absolute inset-0 overflow-clip rounded-[inherit]">
                <div
                    className={cn(
                        'absolute bottom-0 left-0 -translate-x-(--dx)',
                        isBig ? BIG : WIDTHS[use.kind],
                        // For the longer lines in the tab.
                        aside?.body !== undefined && 'min-w-124',
                    )}
                    ref={contentRef}
                >
                    <Content
                        isAway={isAway}
                        key={holds}
                        picture={picture}
                        prompt={prompt}
                        use={use}
                    />
                </div>
            </div>
            <NoticeTabs holding={holding} notice={aside} side={isBig ? 'below' : 'above'} />
        </div>
    )
}
