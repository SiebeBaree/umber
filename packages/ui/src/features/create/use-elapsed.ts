import { useEffect, useState } from 'react'

import type { FinishedJob, GenerationJob } from '../generate/job'

/** How long a finished run took, in whole seconds, if known. Never zero: nothing is made in none. */
export function secondsOf({ generationMs }: FinishedJob): number | undefined {
    return generationMs === undefined ? undefined : Math.max(1, Math.round(generationMs / 1000))
}

/** Whole seconds a run took, or has taken so far, ticking while it works. */
export function useElapsed(job: GenerationJob): number | undefined {
    const running = job.status === 'running' && job.startedAt !== undefined
    const [now, setNow] = useState(() => Date.now())

    useEffect(() => {
        if (!running) {
            return
        }

        const timer = setInterval(() => {
            setNow(Date.now())
        }, 1000)

        return () => {
            clearInterval(timer)
        }
    }, [running])

    if (job.status === 'done') {
        return secondsOf(job)
    }

    return job.startedAt === undefined
        ? undefined
        : Math.max(0, Math.round((now - job.startedAt) / 1000))
}
