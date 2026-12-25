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

/** A band of light that goes over a picture for as long as something is being made of it. */
export function Sheen() {
    return (
        <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
            <span className="absolute inset-y-0 right-full w-1/2 animate-sheen bg-linear-to-r from-transparent via-white/45 to-transparent" />
        </span>
    )
}

/** Where a picture is going to be: who is making it, and for how long. */
export function Waiting({ job: { providerId, startedAt } }: { readonly job: RunningJob }) {
    const seconds = useSeconds(startedAt)

    return (
        <div className="unmade absolute inset-0 grid place-items-center">
            <span aria-hidden className="glow absolute -inset-[30%] animate-drift opacity-70" />
            <Sheen />
            <ProviderMark
                className="relative size-7 animate-breathe opacity-35"
                provider={providerId}
            />
            {seconds === undefined ? null : (
                <p className="absolute bottom-2.5 left-3 font-semibold text-soft tabular-nums">
                    {seconds} s
                </p>
            )}
        </div>
    )
}
