import type { UsageRecord } from './records'

/**
 * What a run cost, written the same way wherever a finished one is listed: a
 * charge the provider reported stands as it is, and "~" marks Umber's own
 * estimate. Null when nobody knows.
 */
export function costLabel({
    cost,
    estimatedCost,
}: Pick<UsageRecord, 'cost' | 'estimatedCost'>): string | null {
    const amount = cost ?? estimatedCost

    if (amount == null) {
        return null
    }

    if (amount > 0 && amount < 0.005) {
        return '<$0.01'
    }

    return `${cost === undefined && amount > 0 ? '~' : ''}$${amount.toFixed(2)}`
}
