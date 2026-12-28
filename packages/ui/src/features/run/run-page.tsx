import { useSize } from '../../lib/use-size'
import { useWhen } from '../../lib/use-when'
import { isChoosing } from '../bar/is-choosing'
import { useCreate } from '../create/create-context'
import { useGallery } from '../gallery/gallery-context'
import { runSlots, type Slot } from '../gallery/slots'
import { useGeneration } from '../generate/generation-context'
import { useGo, useIsSheetUp } from '../navigation/where'
import { Flip } from './flip'
import { gridOf } from './grid'
import { RunHead } from './run-head'
import { RunTile } from './run-tile'
import { usePicks } from './use-picks'
import { useShown } from './use-shown'

const GAP = 10

interface TilesProps {
    readonly slots: readonly Slot[]
    readonly onOpen: (id: string) => void
    readonly isAway: boolean
}

/** All of a run in view at once, as large as that goes. */
function Tiles({ isAway, onOpen, slots }: TilesProps) {
    const [area, size] = useSize<HTMLDivElement>()
    const ratios = slots.map(({ ratio }) => ratio)
    const boxes = size === null ? [] : gridOf(ratios, size, GAP)

    return (
        <div
            className="absolute inset-x-5 top-13 bottom-24"
            data-away={isAway || undefined}
            inert={isAway}
            ref={area}
        >
            {slots.map((slot, at) => {
                const box = boxes[at]

                return box === undefined ? null : (
                    <div
                        className="group/tile @container/tile absolute transition-opacity duration-200 has-data-flying:z-10 has-data-flying:transition-none in-data-away:opacity-0"
                        key={slot.key}
                        style={{ left: box.x, top: box.y, width: box.width, height: box.height }}
                    >
                        <RunTile at={at} isAlone={slots.length === 1} onOpen={onOpen} slot={slot} />
                    </div>
                )
            })}
        </div>
    )
}

interface RunPageProps {
    readonly run: string
    /** The one of its pictures that is open on top of it. */
    readonly open: string | undefined
}

/** Everything one press of send made: next to each other, or one at a time when several models made it. */
export function RunPage({ open: opened, run }: RunPageProps) {
    const isAway = opened !== undefined
    const { jobs } = useGeneration()
    const gallery = useGallery()
    const { draft } = useCreate().composer
    const go = useGo()
    const isHere = useIsSheetUp() && !isAway
    const slots = runSlots(run, jobs, gallery)
    const made = slots.flatMap(({ creation }) => creation ?? [])
    const only = slots.length === 1 ? made[0] : undefined
    const isCompared = new Set(slots.map(({ creation, job }) => (creation ?? job).modelId)).size > 1
    const { show, shown } = useShown(slots, opened, isHere && isCompared)
    const open = (id: string) => go.to({ page: 'run', run, piece: id })

    // The only picture of a run opens by itself, unless someone is busy with the next one already.
    useWhen(only, ({ id }) => {
        if (isHere && draft.isUntouched && !isChoosing()) {
            go.to({ page: 'run', run, piece: id }, { replace: true })
        }
    })

    usePicks((at) => {
        const { creation } = slots[at] ?? {}

        if (creation !== undefined) {
            open(creation.id)
        }
    }, isHere && !isCompared)

    return (
        <>
            {isAway ? null : <RunHead made={made} shown={isCompared ? shown : undefined} />}
            {isCompared && shown ? (
                <Flip isAway={isAway} onOpen={open} onShow={show} shown={shown} slots={slots} />
            ) : (
                <Tiles isAway={isAway} onOpen={open} slots={slots} />
            )}
        </>
    )
}
