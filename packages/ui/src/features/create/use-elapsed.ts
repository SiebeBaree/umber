import { useEffect, useState } from 'react'

import type { FinishedJob, GenerationJob } from '../generate/job'

/** How long a finished run took, in whole seconds. Never zero: nothing is made in none. */
export function secondsOf(job: FinishedJob): number {
    return Math.max(1, Math.round(job.generationMs / 1000))
}

/** Whole seconds a run took, or has taken so far, ticking while it works. */
export function useElapsed(job: GenerationJob): number {
    const running = job.status === 'running'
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

    return job.status === 'running'
        ? Math.max(0, Math.round((now - job.startedAt) / 1000))
        : secondsOf(job)
}
