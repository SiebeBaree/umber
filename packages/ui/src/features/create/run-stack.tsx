import { motion, type Transition } from 'motion/react'
import { useEffect, useRef } from 'react'

import { scrollParentOf } from '../../lib/scroll-parent'
import type { GenerationJob, StartInput } from '../generate/generation-context'
import { CompareView } from './compare-view'
import { GenerationView } from './generation-view'
import { TryAnotherHint } from './try-another'

const ENTER = { opacity: 0, scale: 0.985 }
const SETTLED = { opacity: 1, scale: 1 }
const TRANSITION: Transition = { duration: 0.3, ease: [0.22, 1, 0.36, 1] }

/**
 * Brings a new run into view by scrolling the page to its very bottom, rather
 * than to the bottom of the run itself: the composer is docked over the last
 * stretch of the page, so stopping where the run ends leaves it sitting behind
 * the panel and the last inch to scroll left to whoever is watching.
 *
 * The scroll is repeated once the docking spring has settled, because the
 * first run of a session changes the page's height while it animates and the
 * bottom it was heading for moves out from under it.
 */
function useFollowNewest(newestId: string | undefined) {
    const stackRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (newestId === undefined) {
            return
        }

        const scroller = scrollParentOf(stackRef.current)

        const toBottom = () => {
            scroller?.scrollTo({ top: scroller.scrollHeight, behavior: 'smooth' })
        }

        toBottom()

        // ...unless the page is deliberately scrolled in the meantime, in
        // which case following the run would be taking the page back off
        // whoever is reading it.
        const settled = setTimeout(toBottom, 500)

        const cancel = () => {
            clearTimeout(settled)
        }

        scroller?.addEventListener('wheel', cancel, { once: true, passive: true })
        scroller?.addEventListener('touchmove', cancel, { once: true, passive: true })

        return () => {
            cancel()
            scroller?.removeEventListener('wheel', cancel)
            scroller?.removeEventListener('touchmove', cancel)
        }
    }, [newestId])

    return stackRef
}

/** The runs as the stage shows them: one row for a comparison, one for any other run. */
function rowsOf(jobs: readonly GenerationJob[]): readonly (readonly GenerationJob[])[] {
    const rows = new Map<string, GenerationJob[]>()

    for (const job of jobs) {
        const id = job.compareId ?? job.id
        rows.set(id, [...(rows.get(id) ?? []), job])
    }

    return [...rows.values()]
}

export interface RunStackProps {
    readonly jobs: readonly GenerationJob[]
    /** What the last send asked for, when that was a single run. */
    readonly sent: StartInput | null
}

/**
 * The runs, in the order they were asked for, with the newest scrolled to.
 * A finished run stays where it is: it is not the point of attention any more,
 * and moving it would pull the eye off whatever just started.
 */
export function RunStack({ jobs, sent }: RunStackProps) {
    const stackRef = useFollowNewest(jobs.at(-1)?.id)

    return (
        <div className="flex w-full flex-col items-center gap-12" ref={stackRef}>
            {rowsOf(jobs).map((row) => {
                const [job, ...others] = row

                return job === undefined ? null : (
                    <motion.div
                        animate={SETTLED}
                        className="flex w-full flex-col items-center"
                        initial={ENTER}
                        key={job.compareId ?? job.id}
                        transition={TRANSITION}
                    >
                        {others.length === 0 ? (
                            <>
                                <GenerationView job={job} />
                                <TryAnotherHint jobs={jobs} sent={sent} />
                            </>
                        ) : (
                            <CompareView jobs={row} />
                        )}
                    </motion.div>
                )
            })}
        </div>
    )
}
