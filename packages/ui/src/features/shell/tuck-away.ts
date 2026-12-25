import { useRouter } from '@tanstack/react-router'
import { useEffect, type RefObject } from 'react'

import { bump } from '../../lib/bump'
import { prefersStill } from '../../lib/springs'
import { copyOf } from '../pictures/copy-of'

/** More would only be a crowd. */
const MOST = 8

/** How high a picture still is when it goes in, and how long it is on its way. */
const HEIGHT = 30
const DURATION = 460

const EASE = 'cubic-bezier(0.5, 0, 0.2, 1)'

/** The run or the picture an address is about, if it is about any. */
function subjectOf(path: string): string | undefined {
    return /^\/(?:run|gallery)\/([^/]+)/u.exec(path)?.[1]
}

/** Sends a copy of each picture on the sheet to the button, because the pictures themselves go with their page. */
function tuckInto(button: HTMLElement) {
    const pictures = [
        ...document.querySelectorAll<HTMLElement>('[data-sheet] [data-picture]'),
    ].filter(
        (picture) =>
            picture.closest('[inert]') === null &&
            picture.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
    )
    const to = button.getBoundingClientRect()

    for (const picture of pictures.slice(0, MOST)) {
        const { copy, place } = copyOf(picture, 'z-15')
        const x = to.x + to.width / 2 - (place.x + place.width / 2)
        const y = to.y + to.height / 2 - (place.y + place.height / 2)

        copy.animate(
            [
                { transform: 'none', opacity: 1 },
                { opacity: 1, offset: 0.7 },
                {
                    transform: `translate(${x}px, ${y}px) scale(${HEIGHT / place.height})`,
                    opacity: 0,
                },
            ],
            { duration: DURATION, easing: EASE, fill: 'forwards' },
        ).addEventListener('finish', () => copy.remove())
        // For as long as the page takes to leave with the picture still on it.
        picture.animate([{ opacity: 0 }, { opacity: 0 }], { duration: DURATION * 1.4 })
    }

    if (pictures.length > 0) {
        bump(button, DURATION * 0.75)
    }
}

/**
 * Shows where pictures are kept: whoever leaves them for New, or for the next
 * run, sees them go to the gallery.
 */
export function useTuckAway(galleryButton: RefObject<HTMLElement | null>): void {
    const router = useRouter()

    useEffect(
        () =>
            router.subscribe('onBeforeNavigate', ({ fromLocation, toLocation }) => {
                const from = subjectOf(fromLocation?.pathname ?? '')
                const to = subjectOf(toLocation.pathname)
                const isLeaving =
                    toLocation.pathname === '/' ||
                    (to !== undefined &&
                        to !== from &&
                        fromLocation?.pathname.startsWith('/run') === true &&
                        toLocation.pathname.startsWith('/run'))

                if (
                    from !== undefined &&
                    isLeaving &&
                    galleryButton.current !== null &&
                    !prefersStill()
                ) {
                    tuckInto(galleryButton.current)
                }
            }),
        [galleryButton, router],
    )
}
