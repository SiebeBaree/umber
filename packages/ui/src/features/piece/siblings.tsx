import { cn } from '../../lib/cn'
import type { Creation } from '../gallery/records'
import type { Slot } from '../gallery/slots'
import { Frame } from '../pictures/frame'
import { OpenButton } from '../pictures/open-button'
import { Photo } from '../pictures/photo'
import { Waiting } from '../pictures/waiting'

/** The room one takes at most. */
const WIDTH = 80
const HEIGHT = 96

/** How much of the page the strip takes, with the space beside it. */
export const STRIP = WIDTH + 12

/** How big a picture of this shape is in the strip. */
export function stripSize(ratio: number) {
    const width = Math.min(WIDTH, HEIGHT * ratio)

    return { width, height: width / ratio }
}

/** The others of the same run, beside the open one. */
export function Siblings({
    hidden,
    onPick,
    slots,
}: {
    readonly hidden: boolean
    readonly slots: readonly Slot[]
    readonly onPick: (creation: Creation) => void
}) {
    return (
        <div
            className={cn(
                'flex flex-col gap-2.5 transition-opacity duration-200',
                hidden && 'opacity-0',
            )}
            inert={hidden}
        >
            {slots.map(({ creation, job, key, ratio }) => (
                <div
                    className="relative transition-[scale] duration-300 ease-spring hover:scale-105"
                    key={key}
                    style={stripSize(ratio)}
                >
                    <Frame className="rounded-tick" id={creation?.id ?? key} level="strip">
                        {job ? <Waiting job={job} /> : <Photo creation={creation} />}
                    </Frame>
                    {creation === undefined ? null : (
                        <OpenButton
                            about={creation.prompt}
                            className="rounded-tick"
                            onClick={() => onPick(creation)}
                        />
                    )}
                </div>
            ))}
        </div>
    )
}
