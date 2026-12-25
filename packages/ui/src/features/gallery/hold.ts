import { motionValue } from 'motion/react'

import { moveTogether, SPRINGS } from '../../lib/springs'
import { copyOf } from '../pictures/copy-of'

/** The room a held picture takes at most. */
const WIDTH = 128
const HEIGHT = 92

/** How it hangs, in degrees, and how far it swings with the speed it is carried at. */
const LEAN = 3
const SWING = 0.012
const FARTHEST = 9

/** How small it gets over something that takes it, and as it goes in. */
const OVER = 0.62
const INSIDE = 0.15

/** How far it hangs under something high in the window, whose name is still to be read. */
const BELOW = 44

interface Point {
    readonly x: number
    readonly y: number
}

function middleOf({ height, width, x, y }: DOMRect): Point {
    return { x: x + width / 2, y: y + height / 2 }
}

function badge(count: number, scale: number): HTMLElement {
    const element = document.createElement('span')

    element.className =
        'absolute -top-2.5 -right-2.5 grid h-6 min-w-6 place-items-center rounded-tile bg-accent px-1.75 text-small font-semibold text-white'
    element.textContent = `${count}`
    // It hangs on a picture that is made smaller, and is not to get smaller itself.
    element.style.scale = `${1 / scale}`

    return element
}

/** Hangs something on springs, on which it swings when it goes fast. Returns the way to send it somewhere. */
function hang(copy: HTMLElement) {
    const at = { x: motionValue(0), y: motionValue(0), scale: motionValue(1), lean: motionValue(0) }

    return moveTogether(at, () => {
        const swing = Math.max(-FARTHEST, Math.min(FARTHEST, at.x.getVelocity() * SWING))

        copy.style.transform = `translate(${at.x.get()}px, ${at.y.get()}px) scale(${at.scale.get()}) rotate(${at.lean.get() + swing}deg)`
    }).send
}

/** Picks a picture up, to hang under the pointer. */
export function hold(picture: HTMLElement, count: number) {
    const { copy, place } = copyOf(picture, 'z-30')
    const home = middleOf(place)
    const small = Math.min(WIDTH / place.width, HEIGHT / place.height)

    if (count > 1) {
        copy.append(badge(count, small))
    }

    copy.classList.add('will-change-transform')
    copy.firstElementChild?.classList.add('shadow-lift')
    // The one on the wall stays where it is, as a shadow of itself.
    picture.style.opacity = '0.3'

    const send = hang(copy)

    return {
        carry: ({ x, y }: Point, isOver: boolean) => {
            const under = isOver && y < window.innerHeight / 2 ? BELOW : 0
            const there = { x: x - home.x, y: y - home.y + under }

            void send(
                isOver
                    ? { ...there, scale: small * OVER, lean: 0 }
                    : { ...there, scale: small, lean: LEAN },
                SPRINGS.held,
            )
        },
        /** Lets it go into something. */
        dropInto: async (target: HTMLElement) => {
            const { x, y } = middleOf(target.getBoundingClientRect())
            const inside = { x: x - home.x, y: y - home.y, scale: small * INSIDE, lean: 0 }

            picture.style.opacity = ''
            copy.animate({ opacity: 0 }, { duration: 260, fill: 'forwards' })
            await send(inside, SPRINGS.held)
            copy.remove()
        },
        /** Nothing took it, so it goes back to where it was. */
        giveBack: async () => {
            await send({ x: 0, y: 0, scale: 1, lean: 0 }, SPRINGS.held)
            picture.style.opacity = ''
            copy.remove()
        },
    }
}
