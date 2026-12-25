import { useMemo } from 'react'

import type { GenerationJob } from '../generate/generation-context'
import { ratioParts } from './catalog'
import { ComparedRun } from './compared-run'
import { CopyComparison } from './copy-comparison'
import { CHROME_HEIGHT } from './generation-view'

/** As wide as fits, and never so wide that the row outgrows the window's height. */
function rowMaxWidth(jobs: readonly GenerationJob[]): string {
    const ratios = jobs.map(({ ratio }) => {
        const { height, width } = ratioParts(ratio)

        return width / height
    })

    return `min(100%, calc(${jobs.length} * max(140px, 100vh - ${CHROME_HEIGHT + 60}px) * ${Math.min(...ratios)} + ${(jobs.length - 1) * 16}px))`
}

/** One prompt on several models: a row of equal pictures, each with its name, price and time. */
export function CompareView({ jobs }: { readonly jobs: readonly GenerationJob[] }) {
    const style = useMemo(
        () => ({
            maxWidth: rowMaxWidth(jobs),
            gridTemplateColumns: `repeat(${jobs.length}, minmax(0, 1fr))`,
        }),
        [jobs],
    )
    const done = jobs.every((job) => job.status === 'done')

    return (
        <div className="flex w-full flex-col items-center gap-3">
            <div className="grid w-full items-start gap-4" style={style}>
                {jobs.map((job) => (
                    <ComparedRun job={job} jobs={jobs} key={job.id} />
                ))}
            </div>

            {/* Holds its place while the runs work, so nothing moves when they land. */}
            <div className="h-8">{done ? <CopyComparison jobs={jobs} /> : null}</div>
        </div>
    )
}
