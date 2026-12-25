import { useCallback } from 'react'

import type { Creation } from '../gallery/records'
import type { GenerationJob } from '../generate/generation-context'
import { RenderingTile } from '../generate/rendering-tile'
import { useViewer } from '../viewer/viewer-context'
import { formatCost } from './pricing'
import { ResultTile } from './result-tile'
import { useElapsed } from './use-elapsed'

/** The one picture a compared run makes, once it is there. */
export function pictureOf(job: GenerationJob): Creation | undefined {
    return job.status === 'done' ? job.outputs[0] : undefined
}

/** What the run was charged, or will be as far as anybody can tell. Null when nobody can. */
function costOf(job: GenerationJob): number | null {
    return pictureOf(job)?.cost ?? job.estimatedCost ?? null
}

/** "$0.04 · 12s", without what is not known. */
export function detailOf(job: GenerationJob, seconds: number | undefined): string {
    const cost = costOf(job)

    return [cost === null ? null : formatCost(cost), seconds === undefined ? null : `${seconds}s`]
        .filter((fact) => fact !== null)
        .join(' · ')
}

/** One model's answer to the prompt, with nothing under it but its name, price and time. */
export function ComparedRun({
    job,
    jobs,
}: {
    readonly job: GenerationJob
    /** The whole comparison, which the viewer walks through. */
    readonly jobs: readonly GenerationJob[]
}) {
    const { open } = useViewer()
    const seconds = useElapsed(job)
    const output = pictureOf(job)

    const show = useCallback(() => {
        if (output !== undefined) {
            open(
                output,
                jobs.flatMap((each) => pictureOf(each) ?? []),
            )
        }
    }, [jobs, open, output])

    return (
        <figure className="min-w-0">
            {output === undefined ? (
                <RenderingTile providerId={job.providerId} ratio={job.ratio} />
            ) : (
                <ResultTile
                    index={0}
                    job={job}
                    mediaType={output.mediaType}
                    onOpen={show}
                    url={output.url}
                />
            )}
            <figcaption className="mt-3 text-center text-[13px] text-muted tabular-nums">
                <span className="block truncate font-medium">{job.modelName}</span>
                {detailOf(job, seconds)}
            </figcaption>
        </figure>
    )
}
