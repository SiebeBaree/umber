import { useCallback, useEffect, useMemo, useRef, type MouseEvent } from 'react'

import { Tooltip } from '../../components/ui/tooltip'
import { cn } from '../../lib/cn'
import { useElapsed } from '../create/use-elapsed'
import type { Creation } from '../gallery/records'
import { useGeneration } from '../generate/generation-context'
import type { RunningJob } from '../generate/job'
import { runningFor } from './place'
import type { Place } from './use-place'

/** The keyboard stays with the viewer, where Space plays a clip and does not press a thumbnail again. */
function keepFocus(event: MouseEvent) {
    event.preventDefault()
}

function Miniature({ creation: { kind, url } }: { readonly creation: Creation }) {
    const classes = 'size-full object-cover'

    return kind === 'video' ? (
        <video className={classes} muted preload="metadata" src={url} />
    ) : (
        <img alt="" className={classes} draggable={false} src={url} />
    )
}

function Thumbnail({
    creation,
    current,
    onGo,
}: {
    readonly creation: Creation
    readonly current: boolean
    readonly onGo: (id: string) => void
}) {
    const ref = useRef<HTMLButtonElement>(null)
    const label =
        creation.compareId === undefined ? `Version ${creation.version ?? 1}` : creation.modelName

    useEffect(() => {
        if (current) {
            ref.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
        }
    }, [current])

    const go = useCallback(() => {
        onGo(creation.id)
    }, [creation.id, onGo])

    return (
        <Tooltip label={label}>
            <button
                aria-current={current}
                aria-label={label}
                className={cn(
                    'size-11 shrink-0 cursor-pointer overflow-hidden rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                    current && 'ring-2 ring-accent',
                )}
                onClick={go}
                onMouseDown={keepFocus}
                ref={ref}
                type="button"
            >
                <Miniature creation={creation} />
            </button>
        </Tooltip>
    )
}

/** The place of a result that is still being made, with how long that has taken. */
function RunningTile({ job }: { readonly job: RunningJob }) {
    const seconds = useElapsed(job)

    return (
        <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-ink/[0.06] text-[13px] text-muted tabular-nums">
            {seconds}s
        </span>
    )
}

/** The versions of a picture and what it was compared with. Nothing for one that stands alone. */
export function Thumbnails({ current, go, row: { pictures } }: Place) {
    const { jobs } = useGeneration()
    const running = useMemo(() => runningFor(current, jobs), [current, jobs])

    if (pictures.length + running.length < 2) {
        return null
    }

    return (
        // The padding is room for the rings, which a scrolling row would cut off.
        <nav aria-label="Versions" className="flex max-w-full gap-2 overflow-x-auto p-1">
            {pictures.map((creation) => (
                <Thumbnail
                    creation={creation}
                    current={creation.id === current.id}
                    key={creation.id}
                    onGo={go}
                />
            ))}
            {running.map((job) => (
                <RunningTile job={job} key={job.id} />
            ))}
        </nav>
    )
}
