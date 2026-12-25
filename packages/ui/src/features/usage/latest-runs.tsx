import { TriangleAlert } from 'lucide-react'
import { useState } from 'react'

import { Button } from '../../components/ui/button'
import { costLabel } from '../gallery/cost-label'
import type { Creation, UsageRecord } from '../gallery/records'
import { Still } from '../pictures/still'
import { Group, Row } from '../settings/rows'
import { runsOf } from './runs'

/** How many runs are on show at first, and how many more each press adds. */
const PAGE = 12

/** The time alone says enough about today. */
function whenLabel(createdAt: number): string {
    const date = new Date(createdAt)
    const isToday = date.toDateString() === new Date().toDateString()

    return isToday
        ? date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
        : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function chargeLabel(run: UsageRecord): string {
    if (run.failure !== undefined) {
        return run.failure.charged === 'no' ? 'Not charged' : 'Maybe charged'
    }

    return costLabel(run) ?? 'Unknown'
}

/** What a run made, or a sign that it made nothing. Empty once that is deleted. */
function Preview({
    creation,
    run,
}: {
    readonly run: UsageRecord
    readonly creation: Creation | undefined
}) {
    return (
        <span className="grid h-8.5 w-12 shrink-0 place-items-center overflow-hidden rounded-tick bg-fill text-soft">
            {run.failure === undefined ? null : <TriangleAlert aria-hidden size={17} />}
            {creation === undefined ? null : (
                <Still className="size-full object-cover" creation={creation} />
            )}
        </span>
    )
}

interface LatestRunsProps {
    readonly records: readonly UsageRecord[]
    /** To show what a run made, for as long as that is in the gallery. */
    readonly kept: readonly Creation[]
}

/** Every run, the failed ones included, whatever period the page is about. */
export function LatestRuns({ kept, records }: LatestRunsProps) {
    const [shown, setShown] = useState(PAGE)
    const runs = runsOf(records)
    const pictures = new Map(kept.map((creation) => [creation.id, creation]))

    return (
        <Group title="Latest">
            {runs.slice(0, shown).map((run) => (
                <Row
                    detail={<span title={run.failure?.reason}>{run.failure?.reason}</span>}
                    icon={<Preview creation={pictures.get(run.id)} run={run} />}
                    key={run.id}
                    title={run.modelName}
                >
                    <span className="text-soft">{whenLabel(run.createdAt)}</span>
                    <span className="min-w-22 text-end tabular-nums">{chargeLabel(run)}</span>
                </Row>
            ))}
            {runs.length > shown ? (
                <Button className="-ms-3 mt-2" look="quiet" onClick={() => setShown(shown + PAGE)}>
                    Show more
                </Button>
            ) : null}
        </Group>
    )
}
