import { Download } from 'lucide-react'

import { Button } from '../../components/ui/button'
import { useSize } from '../../lib/use-size'
import { useWhen } from '../../lib/use-when'
import { isChoosing } from '../bar/is-choosing'
import { useCreate } from '../create/create-context'
import { useGallery } from '../gallery/gallery-context'
import { runSlots, type Slot } from '../gallery/slots'
import { useGeneration } from '../generate/generation-context'
import { Back, HeadRow } from '../navigation/head-row'
import { useGo, useIsSheetUp } from '../navigation/where'
import { usePictureActions } from '../pictures/use-picture-actions'
import { gridOf } from './grid'
import { RunTile } from './run-tile'
import { usePicks } from './use-picks'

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
    const models = new Set(slots.map(({ creation, job }) => (creation ?? job).modelId))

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
                        <RunTile
                            at={at}
                            isAlone={slots.length === 1}
                            onOpen={onOpen}
                            saysModel={models.size > 1}
                            slot={slot}
                        />
                    </div>
                )
            })}
        </div>
    )
}

interface RunPageProps {
    readonly run: string
    /** One of its pictures is open on top of it. */
    readonly isAway: boolean
}

/** Everything one press of send made, next to each other. */
export function RunPage({ isAway, run }: RunPageProps) {
    const { jobs } = useGeneration()
    const gallery = useGallery()
    const { draft } = useCreate().composer
    const { save } = usePictureActions()
    const go = useGo()
    const isHere = useIsSheetUp() && !isAway
    const slots = runSlots(run, jobs, gallery)
    const made = slots.flatMap(({ creation }) => creation ?? [])
    const only = slots.length === 1 ? made[0] : undefined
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
    }, isHere)

    return (
        <>
            {isAway ? null : (
                <HeadRow>
                    <Back />
                    {made.length > 1 ? (
                        <Button className="ms-auto" look="quiet" onClick={() => void save(made)}>
                            <Download aria-hidden size={17} />
                            Save all
                        </Button>
                    ) : null}
                </HeadRow>
            )}
            <Tiles isAway={isAway} onOpen={open} slots={slots} />
        </>
    )
}
