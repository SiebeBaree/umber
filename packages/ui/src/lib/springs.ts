import {
    animate,
    frame,
    type AnimationPlaybackControlsWithThen,
    type MotionValue,
} from 'motion/react'

/**
 * Every movement that CSS cannot make by itself: a spring, described by how fast
 * it answers (`response`, in seconds) and how much it overshoots (`damping`, 1 is
 * not at all). A spring that gets a new target halfway keeps its speed, so
 * nothing ever has to finish before it can turn around.
 */
function spring(response: number, damping: number) {
    const stiffness = ((2 * Math.PI) / response) ** 2

    return {
        type: 'spring',
        stiffness,
        damping: 2 * damping * Math.sqrt(stiffness),
        mass: 1,
    } as const
}

export type Spring = ReturnType<typeof spring>

export const SPRINGS = {
    /** The sheet coming up and going down. Short, because someone waits for what is on it. */
    sheetUp: spring(0.26, 1),
    sheetDown: spring(0.24, 1),
    /** The bar on its way to another page, and only growing with its text. */
    barMove: spring(0.3, 0.92),
    barGrow: spring(0.3, 1),
    /** A picture on its way to another place, and to the whole window. */
    picture: spring(0.44, 0.86),
    fill: spring(0.46, 0.92),
    /** What hangs under the pointer. */
    held: spring(0.2, 0.82),
} as const

/** Whether to put things where they belong at once. */
export function prefersStill(): boolean {
    return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true
}

interface Way {
    /** Puts it there at once. */
    readonly still?: boolean
    /** The speed it already has, when something else was carrying it. */
    readonly velocity?: number
    /** In seconds. */
    readonly delay?: number
}

/** Sends a value to its target along a spring. */
export function glide(
    value: MotionValue<number>,
    target: number,
    along: Spring,
    { still = false, ...rest }: Way = {},
): AnimationPlaybackControlsWithThen | null {
    if (still || prefersStill()) {
        value.jump(target)

        return null
    }

    return animate(value, target, { ...along, ...rest })
}

interface JointWay<Part extends string> extends Omit<Way, 'velocity'> {
    /** Left out, each goes on at the speed it already has. */
    readonly velocity?: Readonly<Record<Part, number>>
}

/**
 * Moves a few numbers as the one thing they are, and draws it once a frame for as
 * long as any of them moves.
 */
export function moveTogether<Part extends string>(
    values: Readonly<Record<Part, MotionValue<number>>>,
    draw: () => void,
) {
    const all = Object.values<MotionValue<number>>(values)
    const redraw = () => frame.render(draw)
    const stops = all.map((value) => value.on('change', redraw))
    let latest = 0

    return {
        /** For when something else it depends on has changed. */
        redraw,
        /** Says, once it is there and drawn, whether that is still where it has to be. */
        send: async (
            to: Readonly<Record<Part, number>>,
            along: Spring,
            { velocity, ...way }: JointWay<Part> = {},
        ): Promise<boolean> => {
            latest += 1

            const turn = latest
            const glides: (AnimationPlaybackControlsWithThen | null)[] = []

            for (const part in values) {
                const speed = velocity && { velocity: velocity[part] }
                glides.push(glide(values[part], to[part], along, { ...way, ...speed }))
            }

            await Promise.all(glides)
            await new Promise((resolve) => {
                frame.postRender(resolve)
            })

            return turn === latest
        },
        stop: () => {
            for (const stop of stops) {
                stop()
            }

            for (const value of all) {
                value.stop()
            }
        },
    }
}
