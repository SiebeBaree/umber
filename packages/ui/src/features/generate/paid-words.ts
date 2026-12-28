import { formatCost, spelled } from '../create/pricing'
import { sellerName } from '../keys/key-providers'
import type { RunningJob } from './job'

/** What these come to in all, as in "about $0.13". Null when one of them has no price beforehand. */
function priceOf(jobs: readonly RunningJob[]): string | null {
    const total = jobs.reduce<number | null>(
        (sum, { count, estimatedCost }) =>
            sum === null || estimatedCost == null ? null : sum + estimatedCost * count,
        0,
    )

    return total === null ? null : spelled(formatCost(total))
}

/** Whether a run that made nothing was paid for. "Maybe" is everything Umber cannot see. */
export function paidWords(job: RunningJob, charged: 'no' | 'maybe'): string {
    if (charged === 'no') {
        return 'You did not pay.'
    }

    const price = priceOf([job])

    return price === null ? 'You may have paid for it.' : `You may have paid ${price}.`
}

/** "Kling may still charge $1.23.", for whoever stops a run. */
export function mayStillCharge(jobs: readonly RunningJob[]): string {
    const [seller = '', ...others] = new Set(jobs.map(({ via }) => via))
    const name = others.length === 0 ? sellerName(seller) : undefined

    return `${name ?? 'The makers'} may still charge ${priceOf(jobs) ?? 'for it'}.`
}
