import { ArrowUp } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '../../components/ui/button'
import { Tooltip } from '../../components/ui/tooltip'
import { PROVIDERS } from './catalog'
import { formatCost } from './pricing'
import type { PricedOffer, PricedOffers } from './use-offers'

/** What one send costs in all, or null as soon as one of its models cannot say. */
function totalOf(offers: readonly PricedOffer[]): number | null {
    return offers.reduce<number | null>(
        (total, { cost }) => (total === null || cost === null ? null : total + cost),
        0,
    )
}

/** Who sends the bill, when that is somebody else than the maker of every model. */
function sellerOf([{ offer }, ...others]: PricedOffers): string | null {
    const shared =
        offer.via !== offer.model.provider && others.every((other) => other.offer.via === offer.via)

    return shared ? PROVIDERS[offer.via].name : null
}

function explanation(offers: PricedOffers, total: number | null): ReactNode {
    if (offers.length > 1) {
        return (
            <span className="grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 tabular-nums">
                {offers.map(({ cost, offer }) => (
                    <span className="contents" key={offer.model.id}>
                        <span>{offer.model.name}</span>
                        <span className="text-end text-muted">{formatCost(cost)}</span>
                    </span>
                ))}
            </span>
        )
    }

    const seller = PROVIDERS[offers[0].offer.via].name

    return total === null
        ? `${seller} bills you for what the run uses.`
        : `About what ${seller} will bill you for this.`
}

export interface SubmitClusterProps {
    readonly offers: PricedOffers
    readonly blocker: string | null
    readonly canSubmit: boolean
}

/**
 * The estimate sits beside the button rather than inside it: it is
 * information, not an action, and stacking it under the arrow forced the
 * primary control out of line with every other pill in the row.
 *
 * It takes the room the controls leave. Where that is too little for the
 * seller's name the name goes first, and only the tooltip still has it, because
 * a second row of controls would cost more calm than it is worth.
 */
export function SubmitCluster({ blocker, canSubmit, offers }: SubmitClusterProps) {
    const total = totalOf(offers)
    const price = formatCost(total)
    const seller = sellerOf(offers)

    // Never a spinner: a run in flight does not hold the button, and dressing
    // it as busy would say the opposite of what it does.
    const submit = (
        <Button
            aria-label={total === null ? 'Generate, cost varies' : `Generate, estimated ${price}`}
            disabled={!canSubmit || blocker !== null}
            size="icon"
            type="submit"
        >
            <ArrowUp aria-hidden />
        </Button>
    )

    return (
        <div className="flex flex-1 items-center gap-2">
            <div className="@container min-w-11 flex-1 text-end text-[13px] font-medium whitespace-nowrap text-muted tabular-nums">
                <Tooltip label={explanation(offers, total)}>
                    <span className="cursor-default">
                        {seller === null ? null : (
                            <span className="hidden @[10rem]:inline">via {seller} · </span>
                        )}
                        {price}
                    </span>
                </Tooltip>
            </div>

            {blocker === null ? (
                submit
            ) : (
                <Tooltip label={blocker} wrapTrigger>
                    {submit}
                </Tooltip>
            )}
        </div>
    )
}
