import { useEffect, useState } from 'react'

import { cn } from '../../lib/cn'
import { keysHere } from '../../lib/keys-here'

/** How long the pointer rests before a tip shows, and how long the next ones come at once. */
const REST = 550
const WARM = 400

function tipped(target: EventTarget | null): HTMLElement | null {
    return target instanceof Element ? target.closest<HTMLElement>('[data-tip]') : null
}

interface Tip {
    readonly text: string
    /** What does the same from the keyboard. */
    readonly keys: string | undefined
    /** What it is about has something above it that matters more than what is under it. */
    readonly isBelow: boolean
}

type Say = (tip: Tip | null) => void

/** The one tip there can be, and what it is about. */
function createTip(say: Say) {
    let anchor: HTMLElement | null = null
    let lastShown = 0

    const hide = () => {
        if (anchor !== null) {
            anchor.style.removeProperty('anchor-name')
            anchor = null
            lastShown = Date.now()
            say(null)
        }
    }

    return {
        hide,
        show: (element: HTMLElement) => {
            hide()
            anchor = element
            element.style.setProperty('anchor-name', '--tip')
            say({
                text: element.dataset.tip ?? '',
                keys: element.dataset.keys,
                isBelow: element.closest('header, [data-tips-below]') !== null,
            })
        },
        isAbout: (element: HTMLElement | null) => element !== null && element === anchor,
        rest: () => (Date.now() - lastShown < WARM ? 0 : REST),
    }
}

/** Whatever someone does next, a tip is in its way. */
const ENDS = ['pointerdown', 'keydown', 'wheel', 'blur'] as const

/** Watches the whole window for something with a tip, and says which one to show. */
function watch(say: Say): () => void {
    const watching = new AbortController()
    const { signal } = watching
    const tip = createTip(say)
    let timer = 0

    const hide = () => {
        clearTimeout(timer)
        tip.hide()
    }
    const onPointerOver = ({ target }: Event) => {
        const element = tipped(target)

        if (!tip.isAbout(element)) {
            hide()

            if (element !== null) {
                timer = window.setTimeout(tip.show, tip.rest(), element)
            }
        }
    }
    const onFocus = ({ relatedTarget, target }: FocusEvent) => {
        const element = tipped(target)

        // Focus that came from nowhere is a panel handing it back as it closes.
        if (relatedTarget !== null && element?.matches(':focus-visible') === true) {
            clearTimeout(timer)
            tip.show(element)
        }
    }

    window.addEventListener('pointerover', onPointerOver, { passive: true, signal })
    window.addEventListener('focusin', onFocus, { signal })
    for (const end of ENDS) {
        window.addEventListener(end, hide, { capture: true, passive: true, signal })
    }

    return () => {
        hide()
        watching.abort()
    }
}

/**
 * The words that explain a button, for the whole app at once: anything with a
 * `data-tip` gets one, with the keys from its `data-keys`. A single listener costs a wall of a thousand pictures
 * nothing, where a tooltip per button would.
 */
export function Tips() {
    const [tip, setTip] = useState<Tip | null>(null)

    useEffect(() => watch(setTip), [])

    return tip === null ? null : (
        <div
            aria-hidden
            className={cn(
                'pointer-events-none fixed z-50 m-2 max-w-60 animate-appear rounded-tick bg-ink px-2.5 py-1.5 text-small whitespace-pre-line text-white [position-anchor:--tip] [position-try-fallbacks:flip-block]',
                tip.isBelow ? '[position-area:bottom]' : '[position-area:top]',
            )}
            key={tip.text}
        >
            {tip.text}
            {tip.keys === undefined ? null : (
                <span className="ms-2 text-white/65">{keysHere(tip.keys)}</span>
            )}
        </div>
    )
}
