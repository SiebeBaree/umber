import { useCallback, useMemo, useState } from 'react'

import { GenerationDetailDialog } from '../gallery/generation-detail-dialog'
import type { GenerationJob } from '../generate/generation-context'
import { RenderingTile } from '../generate/rendering-tile'
import { ratioParts } from './catalog'
import { ResultTile, VideoResultTile } from './result-tile'
import { useElapsed } from './use-elapsed'

/**
 * One run on the stage above the composer: skeletons while rendering, then the
 * results once they land. Several of these stack when several runs are going at
 * once. A run that made nothing is not here at all — it leaves the stage and
 * says why in a notification.
 */

/**
 * How many tiles this run puts on the stage.
 *
 * While it works, that is what was asked for. Once it lands, it is what
 * actually arrived: a pair of images where one call failed is one picture, and
 * the grid should be a single tile rather than a picture next to a hole.
 */
function tileCount(job: GenerationJob): number {
    return job.status === 'done' ? job.outputs.length : job.count
}

/** Grid shape by tile count: a single, a pair, or a 2×2. */
function columnsFor(count: number): number {
    return count <= 1 ? 1 : 2
}

/**
 * Everything around the stage that costs fixed height: header, the docked
 * composer, paddings and the status line. What the grid may use is the rest.
 */
export const CHROME_HEIGHT = 330

/**
 * Caps the grid so the tallest layout still fits between header and composer.
 * Width follows from the tile height budget and the aspect ratio, so a
 * portrait single stays slim while an ultrawide single takes the row. Tiles
 * never drop under a readable minimum — on an absurdly short window the page
 * scrolls instead.
 */
function gridMaxWidth(job: GenerationJob): string {
    const { height, width } = ratioParts(job.ratio)
    const ratio = width / height
    const count = tileCount(job)
    const columns = columnsFor(count)
    const rows = Math.ceil(count / columns)

    const tileHeight = `max(140px, (100vh - ${CHROME_HEIGHT}px) / ${rows})`

    return `min(100%, calc(${columns} * (${tileHeight}) * ${ratio} + ${(columns - 1) * 16}px))`
}

/**
 * "Rendering with GPT Image 2 · 14s", and in the past tense once it lands. The
 * line stays, because with runs stacking up an unlabelled grid of pictures says
 * nothing about which model made it.
 */
function StatusLine({ job }: { readonly job: GenerationJob }) {
    const seconds = useElapsed(job)

    return (
        <p className="text-[13px] font-medium text-muted tabular-nums">
            {job.status === 'running' ? `Rendering with ${job.modelName}` : job.modelName} ·{' '}
            {seconds}s
        </p>
    )
}

/** The run's own tiles: its finished outputs, or one skeleton per expected one. */
function RunTiles({
    job,
    onOpen,
}: {
    readonly job: GenerationJob
    readonly onOpen: (index: number) => void
}) {
    if (job.status !== 'done') {
        return Array.from({ length: job.count }, (_, index) => (
            <RenderingTile key={index} providerId={job.providerId} ratio={job.ratio} />
        ))
    }

    if (job.kind === 'video') {
        return job.outputs.map((output, index) => (
            <VideoResultTile
                index={index}
                job={job}
                key={output.id}
                mediaType={output.mediaType}
                url={output.url}
            />
        ))
    }

    return job.outputs.map((output, index) => (
        <ResultTile
            index={index}
            job={job}
            key={output.id}
            mediaType={output.mediaType}
            onOpen={onOpen}
            url={output.url}
        />
    ))
}

export function GenerationView({ job }: { readonly job: GenerationJob }) {
    const gridStyle = useMemo(
        () => ({
            maxWidth: gridMaxWidth(job),
            gridTemplateColumns: `repeat(${columnsFor(tileCount(job))}, minmax(0, 1fr))`,
        }),
        [job],
    )

    const [openIndex, setOpenIndex] = useState<number | null>(null)

    const closeDetail = useCallback(() => {
        setOpenIndex(null)
    }, [])

    const openImage =
        openIndex === null || job.status !== 'done' ? null : (job.outputs[openIndex] ?? null)

    return (
        <div className="flex w-full flex-col items-center gap-5">
            <div className="grid w-full gap-4" style={gridStyle}>
                <RunTiles job={job} onOpen={setOpenIndex} />
            </div>

            <StatusLine job={job} />

            {/* No delete here: these tiles mirror one run, and removing a
                creation is the gallery's job. */}
            {openImage === null ? null : (
                <GenerationDetailDialog image={openImage} onClose={closeDetail} />
            )}
        </div>
    )
}
