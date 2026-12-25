import { motionValue } from 'motion/react'

import { moveTogether, SPRINGS, type Spring } from '../../lib/springs'
import { sheetLift } from '../navigation/lift'

/** Somewhere in the window. A picture never changes shape, so a width says how big it is. */
export interface Spot {
    readonly x: number
    readonly y: number
    readonly width: number
}

/** How fast something flies, in pixels per second. */
type Speed = Spot

const STANDING: Speed = { x: 0, y: 0, width: 0 }

/** From where an element is laid out to where it is seen. */
type Offset = Readonly<Record<'x' | 'y' | 'scale' | 'radius', number>>

interface Way {
    readonly along: Spring
    readonly speed: Speed
    readonly still?: boolean
    readonly delay?: number
}

/**
 * One element that can be somewhere else than where it is laid out. It costs
 * nothing at home: every style it was given is taken off again there.
 */
class Flight {
    readonly #element: HTMLElement
    /** The sheet can be on its way too, and a picture on it keeps its own course. */
    readonly #isOnSheet: boolean
    /** Where it is laid out, with the corners it has there. */
    readonly #atHome: Offset
    readonly #offset = {
        x: motionValue(0),
        y: motionValue(0),
        scale: motionValue(1),
        radius: motionValue(0),
    }
    readonly #movement = moveTogether(this.#offset, () => this.#draw())
    /** Where it belongs right now: at home, or filling the window. */
    #rest: Offset
    /** What is on screen, which can be a frame behind the offset. */
    #drawn = { x: 0, y: 0, scale: 1 }
    #leaveSheet: (() => void) | null = null

    constructor(element: HTMLElement) {
        const radius = Number(getComputedStyle(element).borderTopLeftRadius.replace('px', ''))

        this.#element = element
        this.#isOnSheet = element.closest('[data-sheet]') !== null
        this.#atHome = { x: 0, y: 0, scale: 1, radius }
        this.#rest = this.#atHome
        this.#offset.radius.jump(radius)
    }

    /** Makes it come from somewhere else to where it belongs. */
    comeFrom(spot: Spot, speed: Speed, delay: number) {
        const home = this.#home()

        this.#offset.x.jump(spot.x - home.x)
        this.#offset.y.jump(spot.y - home.y)
        this.#offset.scale.jump(spot.width / home.width)
        this.#offset.radius.jump(this.#atHome.radius)
        void this.#send({ along: SPRINGS.picture, speed, delay })
    }

    /** Takes it somewhere and keeps it there, without corners. Null takes it home again. */
    goTo(spot: Spot | null, still: boolean) {
        const home = this.#home()

        this.#rest =
            spot === null
                ? this.#atHome
                : {
                      x: spot.x - home.x,
                      y: spot.y - home.y,
                      scale: spot.width / home.width,
                      radius: 0,
                  }
        void this.#send({ along: SPRINGS.fill, speed: this.speed(), still })
    }

    speed(): Speed {
        if (this.#element.dataset.flying === undefined) {
            return STANDING
        }

        const { scale, x, y } = this.#offset

        return {
            x: x.getVelocity(),
            y: y.getVelocity(),
            width: scale.getVelocity() * this.#home().width,
        }
    }

    #lift(): number {
        return this.#isOnSheet ? sheetLift.get() : 0
    }

    /** Where it is laid out, with the sheet up. */
    #home(): Spot {
        const { width, x, y } = this.#element.getBoundingClientRect()
        const { scale, ...drawn } = this.#drawn

        return { x: x - drawn.x, y: y - drawn.y - this.#lift(), width: width / scale }
    }

    async #send({ along, speed, ...way }: Way) {
        const to = this.#rest
        const { width } = this.#home()
        const arrived = this.#movement.send(to, along, {
            ...way,
            velocity: { x: speed.x, y: speed.y, scale: speed.width / width, radius: 0 },
        })

        this.#element.dataset.flying = ''
        this.#leaveSheet ??= sheetLift.on('change', this.#movement.redraw)
        // Before the first paint, so it is never seen where it is laid out.
        this.#draw()

        if (await arrived) {
            this.#land(to === this.#atHome)
        }
    }

    #draw() {
        const { style } = this.#element
        const scale = this.#offset.scale.get()

        this.#drawn = {
            x: this.#offset.x.get(),
            y: this.#offset.y.get() - this.#lift(),
            scale,
        }
        style.transform = `translate(${this.#drawn.x}px, ${this.#drawn.y}px) scale(${scale})`
        style.borderRadius = `${this.#offset.radius.get() / scale}px`
    }

    #land(isHome: boolean) {
        this.#leaveSheet?.()
        this.#leaveSheet = null
        delete this.#element.dataset.flying

        if (isHome) {
            this.#drawn = { x: 0, y: 0, scale: 1 }
            this.#element.style.removeProperty('transform')
            this.#element.style.removeProperty('border-radius')
        }
    }
}

const flights = new WeakMap<HTMLElement, Flight>()

function flightOf(element: HTMLElement): Flight {
    const flight = flights.get(element) ?? new Flight(element)
    flights.set(element, flight)

    return flight
}

/** Where an element is seen right now, and how fast it is going. */
export function seenAt(element: HTMLElement): { readonly spot: Spot; readonly speed: Speed } {
    return {
        spot: element.getBoundingClientRect(),
        speed: flights.get(element)?.speed() ?? STANDING,
    }
}

/** Makes an element come from somewhere else to where it belongs, at the speed it had there. */
export function flyFrom(element: HTMLElement, from: Spot, speed = STANDING, delay = 0): void {
    flightOf(element).comeFrom(from, speed, delay)
}

/** Takes an element somewhere and keeps it there, without corners. Null takes it home again. */
export function flyTo(element: HTMLElement, to: Spot | null, still = false): void {
    flightOf(element).goTo(to, still)
}
