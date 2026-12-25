import { useCallback, useMemo, useState } from 'react'

import { Button } from '../../components/ui/button'
import { costLabel } from '../gallery/cost-label'
import type { UsageRecord } from '../gallery/creations-db'
import { runsOf } from './runs'

/** How many runs are on show at first, and how many more each press adds. */
const PAGE = 30

/** The time alone says enough about today. */
function whenLabel(createdAt: number): string {
    const date = new Date(createdAt)
    const today = date.toDateString() === new Date().toDateString()

    return date.toLocaleString(undefined, {
        ...(today ? {} : { month: 'short', day: 'numeric' }),
        hour: 'numeric',
        minute: '2-digit',
    })
}

function chargeLabel(run: UsageRecord): string {
    if (run.failure !== undefined) {
        return run.failure.charged === 'no' ? 'Not charged' : 'May have been charged'
    }

    return costLabel(run) ?? 'Unknown'
}

function RunRow({ run }: { readonly run: UsageRecord }) {
    return (
        <li className="border-t border-ink/[0.06] py-3 text-sm first:border-t-0">
            <div className="flex items-baseline gap-3">
                <span className="truncate font-medium">{run.modelName}</span>
                <span className="shrink-0 text-[13px] text-muted tabular-nums">
                    {whenLabel(run.createdAt)}
                </span>
                <span className="ms-auto shrink-0 text-[13px] text-muted tabular-nums">
                    {chargeLabel(run)}
                </span>
            </div>
            {run.failure === undefined ? null : (
                <p className="mt-0.5 text-[13px] text-muted">{run.failure.reason}</p>
            )}
        </li>
    )
}

/** Every run, the failed ones included, whatever period the totals above are about. */
export function RecentRuns({ records }: { readonly records: readonly UsageRecord[] }) {
    const runs = useMemo(() => runsOf(records), [records])
    const [shown, setShown] = useState(PAGE)

    const showMore = useCallback(() => {
        setShown((current) => current + PAGE)
    }, [])

    if (runs.length === 0) {
        return null
    }

    return (
        <section aria-labelledby="recent-runs" className="mt-12">
            <h2 className="font-semibold" id="recent-runs">
                Recent runs
            </h2>
            <ul className="mt-2">
                {runs.slice(0, shown).map((run) => (
                    <RunRow key={run.id} run={run} />
                ))}
            </ul>
            {runs.length > shown ? (
                <Button className="-ms-3.5 mt-3" onClick={showMore} size="sm" variant="ghost">
                    Show more
                </Button>
            ) : null}
        </section>
    )
}
