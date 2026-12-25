import { useLayoutEffect, useRef, type RefObject } from 'react'

import { flyFrom, seenAt, type Spot } from './flight'

/**
 * The same picture can be in several places at once: on the wall, in the strip
 * beside an open one, and open. Only the highest of those is seen, and whenever
 * that changes the picture flies from the one place to the other.
 */
const LEVELS = ['wall', 'strip', 'open'] as const

export type Level = (typeof LEVELS)[number]

interface Place {
    readonly element: HTMLElement
    readonly level: number
    readonly launch: Launch | null
    /** Until it has been shown for the first time. */
    isNew: boolean
}

/** Where something that was not on screen yet comes from. */
export interface Launch {
    readonly spot: Spot
    readonly delay: number
}

/** The launches that happened. The place stays when its picture lands, and is not launched again. */
const launched = new WeakSet<Launch>()

/** Every place of every picture, the highest last. */
const places = new Map<string, readonly Place[]>()

/** Where pictures were that went in this very update. */
const gone = new Map<string, ReturnType<typeof seenAt>>()

/** The pictures whose places changed in this very update. */
const changed = new Set<string>()

/** Whether it can be reached, which nothing can on a page that is on its way out or lies under another. */
function isInUse({ element }: Place): boolean {
    return element.closest('[inert]') === null
}

function isOnScreen({ element }: Place): boolean {
    return (
        element.parentElement?.checkVisibility({
            opacityProperty: true,
            visibilityProperty: true,
        }) === true
    )
}

/** Sends a picture to its highest place from wherever it was seen until now. */
function settle(id: string) {
    const all = places.get(id) ?? []
    const top = all.findLast((place) => isInUse(place)) ?? all.at(-1)

    if (top === undefined) {
        return
    }

    const { element, isNew, launch } = top
    const before = all.findLast((place) => place !== top && isOnScreen(place))
    const from = gone.get(id) ?? (isNew && before ? seenAt(before.element) : undefined)

    for (const place of all) {
        place.element.style.opacity = place === top ? '' : '0'
    }

    top.isNew = false

    if (from !== undefined && isInUse(top)) {
        flyFrom(element, from.spot, from.speed)
    } else if (launch !== null && !launched.has(launch)) {
        launched.add(launch)
        flyFrom(element, launch.spot, undefined, launch.delay)
    }
}

/** Looks at the whole update at once, right after it and before anyone sees it. */
function settleSoon(id: string) {
    if (changed.size === 0) {
        queueMicrotask(() => {
            for (const each of changed) {
                settle(each)
            }

            changed.clear()
            gone.clear()
        })
    }

    changed.add(id)
}

function register(id: string, level: Level, element: HTMLElement, launch: Launch | null) {
    const place: Place = { element, level: LEVELS.indexOf(level), launch, isNew: true }

    places.set(
        id,
        [...(places.get(id) ?? []), place].toSorted((a, b) => a.level - b.level),
    )
    settleSoon(id)

    return () => {
        const rest = (places.get(id) ?? []).filter((each) => each !== place)

        if (rest.length === 0) {
            places.delete(id)
        } else {
            places.set(id, rest)
        }

        // Nobody saw a place that went before its first turn. And measuring costs a
        // layout, so a tile that is only scrolled away goes without it.
        if (
            !place.isNew &&
            level !== 'wall' &&
            element.checkVisibility({ visibilityProperty: true })
        ) {
            gone.set(id, seenAt(element))
            settleSoon(id)
        }
    }
}

/** Gives a picture a place on screen. Put the ref on the element that is the picture and nothing else. */
export function usePlaceOfPicture(
    id: string,
    level: Level,
    launch: Launch | null = null,
): RefObject<HTMLDivElement | null> {
    const ref = useRef<HTMLDivElement>(null)
    const from = useRef(launch)

    useLayoutEffect(
        () => (ref.current === null ? undefined : register(id, level, ref.current, from.current)),
        [id, level],
    )

    return ref
}
