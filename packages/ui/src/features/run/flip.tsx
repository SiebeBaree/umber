import { cn } from '../../lib/cn'
import { ProviderMark } from '../create/catalog/provider-mark'
import type { Slot } from '../gallery/slots'
import { Still } from '../pictures/still'
import { STRIP, stripSize } from '../piece/siblings'
import { RunTile } from './run-tile'

interface FlipProps {
    readonly slots: readonly Slot[]
    /** The one to look at. */
    readonly shown: Slot
    readonly onShow: (slot: Slot) => void
    readonly onOpen: (id: string) => void
    readonly isAway: boolean
}

/** One of the pictures in small, with the key that shows it. */
function Small({
    at,
    isShown,
    onShow,
    slot: { creation, job, ratio },
}: {
    readonly slot: Slot
    readonly at: number
    readonly isShown: boolean
    readonly onShow: () => void
}) {
    const { modelName, providerId } = creation ?? job

    return (
        <button
            aria-label={modelName}
            aria-pressed={isShown}
            className={cn(
                'press relative overflow-clip rounded-tick ring-offset-2',
                isShown && 'ring-2 ring-accent',
            )}
            data-keys={at + 1}
            data-tip={modelName}
            onClick={onShow}
            style={stripSize(ratio)}
            type="button"
        >
            {creation === undefined ? (
                <span className="unmade absolute inset-0 grid place-items-center">
                    <ProviderMark className="size-5 opacity-35" provider={providerId} />
                </span>
            ) : (
                <Still className="absolute inset-0 size-full object-cover" creation={creation} />
            )}
            <span
                aria-hidden
                className="absolute bottom-1 left-1 grid size-5 place-items-center rounded-tick bg-white/94 text-small font-semibold"
            >
                {at + 1}
            </span>
        </button>
    )
}

/**
 * What several models made of the same words, one at a time in the same spot. All
 * of them are there from the start, so going from one to the next is instant.
 */
export function Flip({ isAway, onOpen, onShow, shown, slots }: FlipProps) {
    const { ratio } = shown

    return (
        <div
            className="@container-size absolute inset-x-5 top-13 bottom-24 flex items-center justify-center transition-opacity duration-200 data-away:opacity-0"
            data-away={isAway || undefined}
            inert={isAway}
        >
            <div className="flex items-start gap-3">
                <div
                    className="relative shrink-0"
                    style={{
                        aspectRatio: ratio,
                        width: `min(100cqw - ${STRIP}px, ${ratio * 100}cqh)`,
                    }}
                >
                    {slots.map((slot, at) => (
                        <div
                            className={cn(
                                'group/tile @container/tile absolute inset-0',
                                slot.key !== shown.key && 'invisible',
                            )}
                            key={slot.key}
                        >
                            <RunTile at={at} isAlone onOpen={onOpen} slot={slot} />
                        </div>
                    ))}
                </div>
                <div className="flex flex-col gap-2.5">
                    {slots.map((slot, at) => (
                        <Small
                            at={at}
                            isShown={slot.key === shown.key}
                            key={slot.key}
                            onShow={() => onShow(slot)}
                            slot={slot}
                        />
                    ))}
                </div>
            </div>
        </div>
    )
}
