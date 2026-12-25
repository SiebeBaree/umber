import { useEffect, useRef, useState, type RefObject } from 'react'

import { cn } from '../../lib/cn'
import { useFadeOut } from '../../lib/use-fade-out'
import { useLast } from '../../lib/use-last'
import { useGalleryView } from '../gallery/gallery-view'
import type { Creation } from '../gallery/records'
import type { Where } from '../navigation/where'
import { CreateBar } from './create-bar'
import { PieceBar } from './piece-bar'
import { SearchBar } from './search-bar'
import { SelectionBar } from './selection-bar'
import { useSpringBox, type Stand } from './use-spring-box'
import { useTypeAnywhere } from './use-type-anywhere'

/** What the bar is for. */
type Use =
    | { readonly kind: 'create'; readonly isBig: boolean }
    | { readonly kind: 'piece'; readonly creation: Creation }
    | { readonly kind: 'search' }
    | { readonly kind: 'selection' }

const WIDTHS = {
    create: 'w-[min(780px,100vw-2rem)]',
    piece: 'w-[min(780px,100vw-2rem)]',
    search: 'w-100',
    selection: 'w-max',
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

/** Out of sight the bar keeps what was in it, for on its way there. */
function useUse(where: Where, creation: Creation | undefined) {
    const { selection } = useGalleryView()
    const isIdle =
        where.page === 'settings' ||
        (where.page !== 'new' && where.piece !== undefined && creation === undefined)
    const at = useLast(isIdle ? null : where, NEW)
    const open = useLast<Creation | null>(creation ?? null, null)

    return { isIdle, use: purposeOf(at, open, selection.ids.length > 0) }
}

interface ContentProps {
    readonly use: Use
    readonly prompt: RefObject<HTMLTextAreaElement | null>
    readonly picture: RefObject<HTMLElement | null>
    /** Over the bar, outside its edges. */
    readonly above: HTMLElement | null
    readonly isAway: boolean
}

function Inside({ above, isAway, picture, prompt, use }: ContentProps) {
    switch (use.kind) {
        case 'create': {
            return <CreateBar field={prompt} isAway={isAway} isBig={use.isBig} />
        }
        case 'piece': {
            return (
                <PieceBar
                    above={above}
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

interface BarProps {
    readonly where: Where
    /** The open one. */
    readonly creation: Creation | undefined
    readonly picture: RefObject<HTMLElement | null>
    /** Out of the way of a picture that fills the window. */
    readonly hidden: boolean
}

/**
 * The one place to type and to act: big in the middle of New, low at the bottom
 * of everything else. It is the same bar all along, so it moves from the one to
 * the other instead of being swapped.
 */
export function Bar({ creation, hidden, picture, where }: BarProps) {
    const [above, setAbove] = useState<HTMLElement | null>(null)
    const prompt = useRef<HTMLTextAreaElement>(null)
    const { isIdle, use } = useUse(where, creation)
    const isAway = isIdle || hidden
    const isBig = use.kind === 'create' && use.isBig
    const stand: Stand = isBig ? 'centre' : 'bottom'
    const { boxRef, contentRef } = useSpringBox(isAway ? 'away' : stand, `${use.kind} ${isBig}`)

    useFocus(boxRef, prompt, where)
    useTypeAnywhere(boxRef, !isAway)

    return (
        <div
            className={cn(
                'group/bar fixed bottom-0 left-0 z-20 bg-white shadow-lift will-change-transform',
                'inset-ring-accent transition-[border-radius] duration-300 has-data-over:inset-ring-3 data-over:inset-ring-3',
                isBig ? 'rounded-big' : 'rounded-bar',
            )}
            data-bar
            inert={isAway}
            ref={boxRef}
        >
            <div className="animate-appear [animation-delay:0.15s]" key={use.kind} ref={setAbove} />
            <div className="absolute inset-0 overflow-clip rounded-[inherit]">
                <div
                    className={cn(
                        'absolute bottom-0 left-0 -translate-x-(--dx)',
                        isBig ? BIG : WIDTHS[use.kind],
                    )}
                    ref={contentRef}
                >
                    <Content
                        above={above}
                        isAway={isAway}
                        key={use.kind}
                        picture={picture}
                        prompt={prompt}
                        use={use}
                    />
                </div>
            </div>
        </div>
    )
}
