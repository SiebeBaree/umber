import { expect, test } from 'vitest'

import { costLabel } from '../packages/ui/src/features/gallery/cost-label'
import type { UsageRecord } from '../packages/ui/src/features/gallery/creations-db'
import { runsOf } from '../packages/ui/src/features/usage/runs'

const NOON = new Date(2026, 8, 22, 12).getTime()

function row(id: string, fields: Partial<UsageRecord> = {}): UsageRecord {
    return {
        id,
        modelId: 'nano-banana-3',
        modelName: 'Nano Banana 3',
        via: 'google',
        createdAt: NOON,
        generationMs: 9000,
        estimatedCost: 0.04,
        ...fields,
    }
}

test('the files of one run are one line with the cost of all of them', () => {
    const runs = runsOf([
        row('a'),
        row('b', { createdAt: NOON + 2 }),
        row('later', { createdAt: NOON + 60_000 }),
        row('other', { modelId: 'flux', createdAt: NOON + 1 }),
    ])

    expect(runs.map(({ estimatedCost, id }) => [id, estimatedCost])).toEqual([
        ['later', 0.04],
        ['b', 0.08],
        ['other', 0.04],
    ])
})

test('a run is only charged for real when every file says so', () => {
    expect(runsOf([row('a', { cost: 0.03 }), row('b', { cost: 0.03 })])).toMatchObject([
        { cost: 0.06 },
    ])
    expect(runsOf([row('a', { estimatedCost: null }), row('b')])[0]?.estimatedCost).toBeUndefined()
})

test('failed runs are never put together', () => {
    const failure = { reason: 'Refused', charged: 'no' } as const

    expect(runsOf([row('a', { failure }), row('b', { failure }), row('c')])).toHaveLength(3)
})

test('two runs of which nobody knows how long they took stay two runs', () => {
    const generationMs = undefined

    expect(runsOf([row('a', { generationMs }), row('b', { generationMs })])).toHaveLength(2)
})

test.each([
    [{ cost: 0.0387, estimatedCost: 0.05 }, '$0.04'],
    [{ estimatedCost: 0.04 }, '~$0.04'],
    [{ estimatedCost: 0.002 }, '<$0.01'],
    [{ cost: 0 }, '$0.00'],
    [{ estimatedCost: null }, null],
])('cost %o reads %s', (amounts, label) => {
    expect(costLabel(amounts)).toBe(label)
})
