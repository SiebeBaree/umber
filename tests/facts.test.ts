import { expect, test } from 'vitest'

import { toCreation } from '../packages/ui/src/features/gallery/records'
import { factsOf } from '../packages/ui/src/features/piece/facts'
import { record } from './app'

const facts = (rest: Parameters<typeof record>[1]) =>
    factsOf(toCreation(record('fox', rest))).map(({ label }) => label)

test('the facts of a picture leave out what nobody wrote down', () => {
    expect(facts({ cost: 0.13, generationMs: 9000, via: 'google' })).toEqual([
        'Price',
        'Time',
        'Size',
        'Key',
    ])
    expect(facts({})).not.toContain('Time')
})
