import { expect, test } from 'vitest'

import { ticksUpTo } from '../packages/ui/src/features/usage/ticks'
import { summarizeUsage, totalCostLabel } from '../packages/ui/src/features/usage/usage-summary'

const now = new Date(2026, 8, 22, 12).getTime()

test.each([
    { costs: [null], label: 'Unknown' },
    { costs: [null, 0.1], label: '~$0.10' },
    { costs: [0], label: '$0.00' },
    { costs: [], label: '$0.00' },
])('usage distinguishes costs $costs from a free or empty period', ({ costs, label }) => {
    const records = costs.map((estimatedCost, index) => ({
        id: String(index),
        modelId: 'test',
        modelName: 'Test model',
        createdAt: now,
        estimatedCost,
    }))

    expect(totalCostLabel(summarizeUsage(records, '7', now))).toBe(label)
})

test.each([
    { top: 0.61, least: 0.01, ticks: [0.2, 0.4, 0.6, 0.8] },
    { top: 10, least: 1, ticks: [5, 10] },
    { top: 3, least: 1, ticks: [1, 2, 3] },
    // Nothing yet still draws one line, and never one for half a picture.
    { top: 0, least: 1, ticks: [1] },
])('the lines behind bars up to $top are round amounts', ({ least, ticks, top }) => {
    const drawn = ticksUpTo(top, least)

    expect(drawn).toHaveLength(ticks.length)
    ticks.forEach((tick, at) => expect(drawn[at]).toBeCloseTo(tick))
})
