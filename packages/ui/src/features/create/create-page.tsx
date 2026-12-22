import { AnimatePresence, motion, type Transition } from 'motion/react'
import { useCallback, useMemo, useState } from 'react'

import { cn } from '../../lib/cn'
import { useGeneration, type GenerationJob, type StartInput } from '../generate/generation-context'
import { Examples } from './example-row'
import { PromptComposer } from './prompt-composer'
import { RotatingTitle } from './rotating-title'
import { RunStack, type RunStackProps } from './run-stack'
import { useCreationCount } from './use-creation-count'

/** The same spring the composer panel uses, so the dock reads as one motion. */
const DOCK_MOTION: Transition = { type: 'spring', stiffness: 420, damping: 40, mass: 0.8 }

const FADE_ENTER = { opacity: 0, scale: 0.985 }
const FADE_SETTLED = { opacity: 1, scale: 1 }
const FADE_EXIT = { opacity: 0, scale: 0.985 }

const FADE_TRANSITION: Transition = { duration: 0.3, ease: [0.22, 1, 0.36, 1] }

/**
 * The area above the composer.
 *
 * Idle, the title sits at the *bottom* of it so it hugs the composer one gap
 * below — centring it here instead would strand it halfway up the empty half.
 * The matching spacer under the composer is what centres the pair as a group.
 *
 * No min-h-0: when the runs outgrow a short window, the stage must keep its
 * natural height so the page scrolls rather than the grids painting over the
 * composer.
 */
function Stage({ jobs, sent }: RunStackProps) {
    const idle = jobs.length === 0

    return (
        <div
            className={cn(
                'flex flex-1 flex-col items-center',
                idle ? 'justify-end pb-8' : 'justify-center py-6',
            )}
        >
            <AnimatePresence mode="wait">
                {idle ? (
                    <motion.div
                        animate={FADE_SETTLED}
                        className="w-full"
                        exit={FADE_EXIT}
                        initial={false}
                        key="title"
                        transition={FADE_TRANSITION}
                    >
                        <RotatingTitle />
                    </motion.div>
                ) : (
                    // No exit: clearing the stage takes the runs in the same
                    // frame, so the page collapses once and the composer makes
                    // the trip to the centre as a single motion. Fading them
                    // out first would hold the page at full height while the
                    // composer waited on it.
                    <motion.div
                        animate={FADE_SETTLED}
                        className="flex w-full flex-1 items-center justify-center"
                        initial={FADE_ENTER}
                        key="stage"
                        transition={FADE_TRANSITION}
                    >
                        <RunStack jobs={jobs} sent={sent} />
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}

interface DockProps {
    readonly idle: boolean
    readonly onSent: (runs: readonly StartInput[]) => void
}

/**
 * The composer itself. Idle it is centred, and `layout` glides it down to the
 * dock as the spacer below goes away; once runs are on the stage it stays
 * stuck to the bottom of the window, so a page full of results never scrolls
 * the prompt out of reach.
 *
 * It is `sticky` in both states, not only while docked: idle there is nothing
 * to scroll and sticky changes nothing, whereas taking it off mid-transition
 * drops the panel to its place at the foot of a page that is still full
 * height — which is a teleport, not a glide.
 *
 * Docked, the strip of window below the panel is frosted: results pass
 * *under* the composer as the page scrolls, and without it a picture would
 * show through that gap in full focus, sharper than the glass above it. Blur
 * only, faded in by a mask — a tinted strip reads as a band of colour sitting
 * on the page, which is exactly what this is meant not to be.
 */
function Dock({ idle, onSent }: DockProps) {
    return (
        <motion.div
            className={cn(
                // `sticky` is itself a positioned box, so the frosted strip
                // below anchors to it without a `relative` of its own.
                'sticky bottom-0 z-10 w-full pb-6',
                idle ||
                    "after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-6 after:backdrop-blur-md after:content-[''] after:[mask-image:linear-gradient(to_top,black,transparent)]",
            )}
            layout
            transition={DOCK_MOTION}
        >
            <PromptComposer onSent={onSent} />
        </motion.div>
    )
}

/** The runs this stage shows. Templates shows its own. */
function useCreateJobs(): readonly GenerationJob[] {
    const { jobs } = useGeneration()

    return useMemo(() => jobs.filter((job) => job.origin === 'create'), [jobs])
}

/**
 * The home page. Idle, it is an empty stage: title and composer at centre,
 * the prompt the only thing asking for attention. The first send docks the
 * composer at the bottom and the stage above carries the runs, oldest at the
 * top, the newest right above the composer, each with its own skeletons and
 * results. Sending again never waits on what is already rendering.
 */
export function CreatePage() {
    const jobs = useCreateJobs()
    const idle = jobs.length === 0
    const nothingMade = useCreationCount() === 0

    const [sent, setSent] = useState<StartInput | null>(null)
    const noteSent = useCallback((runs: readonly StartInput[]) => {
        setSent(runs.length === 1 ? (runs[0] ?? null) : null)
    }, [])

    return (
        // 63rem, not the 4xl this used to be: the composer's controls belong on
        // one row, and the widest row the catalog can produce — GPT Image 1
        // Mini, whose models add a quality picker — needs 924px, plus the 48px
        // this container spends on its own padding. Narrower and the toolbar
        // wraps onto a second line; much wider and the prompt starts to sprawl.
        <div className="mx-auto flex w-full max-w-[63rem] flex-1 flex-col px-6">
            <Stage jobs={jobs} sent={sent} />

            <Dock idle={idle} onSent={noteSent} />

            {/* Idle only: balances the title area so the group sits centred. */}
            {idle ? <div className="flex-1 pb-16">{nothingMade ? <Examples /> : null}</div> : null}
        </div>
    )
}
