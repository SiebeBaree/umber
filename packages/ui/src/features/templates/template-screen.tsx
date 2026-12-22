import { motion, type Transition } from 'motion/react'
import type { ComponentType, ReactNode } from 'react'

import { cn } from '../../lib/cn'
import { TopRow } from './top-row'

/**
 * The screen of one template, laid out like Create: idle, a question and the
 * bar at centre; once there is a set, its pictures fill the stage and the bar
 * docks at the bottom.
 */

/** The same spring Create docks its composer on. */
const DOCK_MOTION: Transition = { type: 'spring', stiffness: 420, damping: 40, mass: 0.8 }

export interface TemplateScreenProps {
    /** The question while idle, or what to do next. */
    readonly title: string
    /** Set once the pictures speak for themselves; screen readers keep the title. */
    readonly titleHidden?: boolean
    /** What works on the whole set. */
    readonly Actions?: ComponentType
    readonly Bar: ComponentType
    /** The set. Null while there is none, which is what puts the bar at centre. */
    readonly children: ReactNode | null
}

/** Over a set: the title while it still says something, and what works on all of it. */
function SetRow({
    Actions,
    title,
    titleHidden = false,
}: Pick<TemplateScreenProps, 'Actions' | 'title' | 'titleHidden'>) {
    return (
        <TopRow>
            <h1
                className={cn(
                    'col-start-2 text-lg font-semibold tracking-tight',
                    titleHidden && 'sr-only',
                )}
            >
                {title}
            </h1>
            <div className="col-start-3 flex items-center gap-1 justify-self-end">
                {Actions === undefined ? null : <Actions />}
            </div>
        </TopRow>
    )
}

export function TemplateScreen({ Bar, children, title, ...set }: TemplateScreenProps) {
    const idle = children === null

    return (
        <>
            {idle ? <TopRow /> : <SetRow title={title} {...set} />}

            <div className="mx-auto flex w-full max-w-[63rem] flex-1 flex-col px-6">
                <div className={cn('flex-1', idle ? 'flex flex-col justify-end pb-8' : 'pb-6')}>
                    {idle ? (
                        <h1 className="text-center text-4xl font-semibold tracking-tight text-balance">
                            {title}
                        </h1>
                    ) : (
                        children
                    )}
                </div>

                {/* Docked like Create's composer, with the same frosted strip
                    below it so photos passing under it don't show through sharp. */}
                <motion.div
                    className={cn(
                        'sticky bottom-0 z-10 w-full pb-6',
                        idle ||
                            "after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-6 after:backdrop-blur-md after:content-[''] after:[mask-image:linear-gradient(to_top,black,transparent)]",
                    )}
                    layout
                    transition={DOCK_MOTION}
                >
                    <Bar />
                </motion.div>

                {/* Create's room below, plus what the row above takes. */}
                {idle ? <div aria-hidden className="flex-1 pb-27" /> : null}
            </div>
        </>
    )
}
