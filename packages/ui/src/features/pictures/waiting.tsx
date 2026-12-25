import { useEffect, useState } from 'react'

import { ProviderMark } from '../create/catalog/provider-mark'
import type { RunningJob } from '../generate/job'

/** Whole seconds a run has taken so far. Unknown for a clip that was picked up after a restart. */
export function useSeconds(startedAt: number | undefined): number | undefined {
    const [now, setNow] = useState(() => Date.now())

    useEffect(() => {
        if (startedAt === undefined) {
            return
        }

        const timer = setInterval(() => setNow(Date.now()), 1000)

        return () => clearInterval(timer)
    }, [startedAt])

    return startedAt === undefined ? undefined : Math.max(0, Math.round((now - startedAt) / 1000))
}

/** Where a picture is going to be: who is making it, and for how long. */
export function Waiting({ job: { providerId, startedAt } }: { readonly job: RunningJob }) {
    const seconds = useSeconds(startedAt)

    return (
        <div className="unmade absolute inset-0 grid place-items-center">
            <ProviderMark className="size-7 opacity-45" provider={providerId} />
            {seconds === undefined ? null : (
                <p className="absolute bottom-2.5 left-3 font-semibold text-soft tabular-nums">
                    {seconds} s
                </p>
            )}
        </div>
    )
}
