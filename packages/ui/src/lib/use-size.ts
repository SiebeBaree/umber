import { useLayoutEffect, useRef, useState, type RefObject } from 'react'

export interface Size {
    readonly width: number
    readonly height: number
}

/** A place inside something else. */
export interface Box extends Size {
    readonly x: number
    readonly y: number
}

/** How big an element is, from before it is first painted. Null until then. */
export function useSize<Of extends HTMLElement>(): readonly [RefObject<Of | null>, Size | null] {
    const ref = useRef<Of>(null)
    const [size, setSize] = useState<Size | null>(null)

    useLayoutEffect(() => {
        const element = ref.current

        if (element === null) {
            return
        }

        const measure = () => {
            const { clientHeight: height, clientWidth: width } = element

            setSize((last) =>
                last?.width === width && last.height === height ? last : { width, height },
            )
        }

        measure()
        const observer = new ResizeObserver(measure)
        observer.observe(element)

        return () => observer.disconnect()
    }, [])

    return [ref, size]
}
