import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type RefObject } from 'react'

import { isFocusFree } from '../../lib/focus'
import type { Box, Size } from '../../lib/use-size'
import { useGalleryView } from './gallery-view'
import type { Placed } from './slots'

type Scroll = ReturnType<typeof useGalleryView>['scroll']

/** What the bar at the bottom covers. */
export const COVERED = 84

/**
 * Only what is in view is drawn, and a bit more in both directions. What that is
 * changes once per so many pixels, so in between scrolling is only scrolling.
 */
const STEP = 240
const AHEAD = 2 * STEP

function stepAt(scrollTop: number): number {
    return Math.max(0, Math.floor(scrollTop / STEP))
}

/** Scrolls as far as it goes, and answers where that is. */
function scrollTo(element: HTMLElement, top: number): number {
    element.scrollTop = top

    return element.scrollTop
}

function around(step: number, size: Size | null): Box {
    return {
        x: 0,
        y: step * STEP - AHEAD,
        width: size?.width ?? 0,
        height: STEP + (size?.height ?? 0) + 2 * AHEAD,
    }
}

/** The first picture in view, and how much of its height is over the top of the wall. */
function firstInView(places: readonly Placed[], top: number) {
    const first = places.find(({ box }) => box.y + box.height > top)

    return first && { key: first.slot.key, over: (top - first.box.y) / first.box.height }
}

/**
 * Another width gives every row other pictures. The first one in view stays where
 * it is then. It is the same one until someone scrolls, or it would be another one
 * with every step of a window that is being resized.
 */
function useSteady(
    places: readonly Placed[],
    width: number | undefined,
    { moveTo, scroll }: { readonly moveTo: (top: number) => void; readonly scroll: Scroll },
) {
    const before = useRef(places)
    const steady = useRef<ReturnType<typeof firstInView> | null>(null)

    const hold = useEffectEvent(() => {
        const first = steady.current ?? firstInView(before.current, scroll.get())
        const box = places.find(({ slot }) => slot.key === first?.key)?.box

        if (first !== undefined && box !== undefined) {
            steady.current = first
            moveTo(box.y + first.over * box.height)
        }
    })

    useLayoutEffect(() => {
        hold()
    }, [width])

    useLayoutEffect(() => {
        before.current = places
    }, [places])

    return {
        letGo: () => {
            steady.current = null
        },
    }
}

/**
 * Where the wall is scrolled to, which outlasts a visit to another page. Answers
 * which part of it to draw.
 */
export function useWallScroll(
    area: RefObject<HTMLElement | null>,
    size: Size | null,
    places: readonly Placed[],
) {
    const { scroll, search, tab } = useGalleryView()
    const [step, setStep] = useState(() => stepAt(scroll.get()))
    const isMeasured = size !== null

    const moveTo = (top: number) => {
        const { current } = area

        if (current !== null) {
            const scrollTop = scrollTo(current, top)

            scroll.set(scrollTop)
            setStep(stepAt(scrollTop))
        }
    }
    const { letGo } = useSteady(places, size?.width, { moveTo, scroll })
    const goBack = useEffectEvent(() => {
        letGo()
        moveTo(scroll.get())
    })

    // Back to where it was, before anyone sees it anywhere else.
    useLayoutEffect(() => {
        if (isMeasured) {
            goBack()
        }
    }, [isMeasured, search, tab])

    return {
        inView: around(step, size),
        onScroll: ({ scrollTop }: HTMLElement) => {
            // Where it was put just now, which nobody scrolled to.
            if (scrollTop !== scroll.get()) {
                letGo()
                scroll.set(scrollTop)
                setStep(stepAt(scrollTop))
            }
        },
    }
}

/**
 * Whoever goes back from an open picture finds it in view, however far they walked
 * and whatever happened to the window.
 */
export function useReveal(
    area: RefObject<HTMLElement | null>,
    size: Size | null,
    open: string | undefined,
    box: Box | undefined,
) {
    const isPlaced = box !== undefined
    const reveal = useEffectEvent(() => {
        const { current } = area

        if (box === undefined || current === null) {
            return
        }

        const { clientHeight, scrollTop } = current

        if (box.y + box.height < scrollTop || box.y > scrollTop + clientHeight - COVERED) {
            scrollTo(current, box.y - (clientHeight - box.height) / 2)
        }
    })

    useEffect(() => {
        if (isPlaced) {
            reveal()
        }
    }, [isPlaced, open, size])
}

/** Whoever comes back from an open picture goes on with the keys from there. */
export function useReturn(area: RefObject<HTMLElement | null>, open: string | undefined) {
    useEffect(() => {
        const { current } = area

        return () => {
            if (open !== undefined && isFocusFree()) {
                current
                    ?.querySelector<HTMLElement>(`[data-hold="${open}"]`)
                    ?.focus({ preventScroll: true })
            }
        }
    }, [area, open])
}

/** Longer than it takes a resize or the next letter to follow the one before. */
const SETTLES = 200

/**
 * Pictures slide when one of them comes or goes. When all of them do, because of
 * other words, another tab or a window of another size, they are there at once.
 */
export function useIsStill(): boolean {
    const { search, tab } = useGalleryView()
    const looksAt = `${tab} ${search}`
    const [settled, setSettled] = useState(looksAt)
    const [isResizing, setResizing] = useState(false)

    useEffect(() => {
        const timer = setTimeout(() => setSettled(looksAt), SETTLES)

        return () => clearTimeout(timer)
    }, [looksAt])

    useEffect(() => {
        let timer = 0
        const onResize = () => {
            clearTimeout(timer)
            setResizing(true)
            timer = window.setTimeout(() => setResizing(false), SETTLES)
        }

        window.addEventListener('resize', onResize)

        return () => {
            clearTimeout(timer)
            window.removeEventListener('resize', onResize)
        }
    }, [])

    return isResizing || settled !== looksAt
}
