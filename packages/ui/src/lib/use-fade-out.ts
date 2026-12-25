import { useLayoutEffect, type RefObject } from 'react'

import { prefersStill } from './springs'

/** Puts a copy where an element is in the middle of its parent, and lets that fade. */
function leaveCopy(element: HTMLElement, parent: HTMLElement) {
    const copy = element.cloneNode(true)
    const bottom = parent.clientHeight - element.offsetTop - element.offsetHeight
    const isBelowWindow = element.getBoundingClientRect().top >= window.innerHeight

    if (!(copy instanceof HTMLElement) || isBelowWindow) {
        return
    }

    // One more than its width, which is rounded: words that just fit would fold.
    copy.dataset.copy = ''
    copy.inert = true
    copy.style.cssText = `position: absolute; bottom: ${bottom}px; left: 50%; width: ${element.offsetWidth + 1}px; translate: -50%; --dx: 0px; --dy: 0px;`
    parent.append(copy)

    const { opacity } = getComputedStyle(element)
    const fade = copy.animate({ opacity: [opacity, '0'] }, { duration: 140, easing: 'ease-out' })
    fade.addEventListener('finish', () => copy.remove())
}

/**
 * What came up softly also goes softly. React takes an element away at once, so
 * a copy of it does the fading.
 */
export function useFadeOut(ref: RefObject<HTMLElement | null>): void {
    useLayoutEffect(() => {
        const { current: element } = ref

        return () => {
            const parent = element?.parentElement

            if (element && parent && !prefersStill()) {
                leaveCopy(element, parent)
            }
        }
    }, [ref])
}
