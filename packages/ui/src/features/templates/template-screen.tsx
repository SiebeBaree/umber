import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { motion, type Transition } from 'motion/react'
import type { ComponentType, ReactNode } from 'react'

import { Button } from '../../components/ui/button'
import { Tooltip } from '../../components/ui/tooltip'
import { cn } from '../../lib/cn'

/**
 * The screen of one template, laid out like Create: idle, a question and the
 * bar at centre; once there is a set, its pictures fill the stage and the bar
 * docks at the bottom.
 */

/** The same spring Create docks its composer on. */
const DOCK_MOTION: Transition = { type: 'spring', stiffness: 420, damping: 40, mass: 0.8 }

function BackButton() {
    return (
        <Tooltip label="Back">
            <Button asChild className="justify-self-start" size="icon" variant="ghost">
                <Link aria-label="Back to Templates" to="/templates">
                    <ArrowLeft aria-hidden />
                </Link>
            </Button>
        </Tooltip>
    )
}

export interface TemplateScreenProps {
    /** The question while idle, or what to do next. */
    readonly title: string
    /** Set once the pictures speak for themselves; screen readers keep the title. */
    readonly titleHidden?: boolean
    /** What works on the whole set, at the end of the title row. */
    readonly Actions?: ComponentType
    readonly Bar: ComponentType
    /** The set. Null while there is none, which is what puts the bar at centre. */
    readonly children: ReactNode | null
}

function TitleRow({
    Actions,
    idle,
    title,
    titleHidden = false,
}: Pick<TemplateScreenProps, 'Actions' | 'title' | 'titleHidden'> & { readonly idle: boolean }) {
    return (
        <div className="grid min-h-9 grid-cols-[1fr_auto_1fr] items-center gap-4">
            <BackButton />
            <div>
                <h1
                    className={cn(
                        'text-center font-semibold tracking-tight text-balance',
                        idle ? 'text-4xl' : 'text-lg',
                        titleHidden && 'sr-only',
                    )}
                >
                    {title}
                </h1>
            </div>
            <div className="flex items-center gap-1 justify-self-end">
                {Actions === undefined ? null : <Actions />}
            </div>
        </div>
    )
}

export function TemplateScreen({ Bar, children, ...titleRow }: TemplateScreenProps) {
    const idle = children === null

    return (
        <div className="mx-auto flex w-full max-w-[63rem] flex-1 flex-col px-6">
            <div
                className={cn(
                    'flex flex-1 flex-col',
                    idle ? 'justify-end pb-8' : 'gap-4 pt-2 pb-6',
                )}
            >
                <TitleRow idle={idle} {...titleRow} />
                {children}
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

            {idle ? <div aria-hidden className="flex-1 pb-16" /> : null}
        </div>
    )
}
