import { expect, test } from 'vitest'

import { toCreation } from '../packages/ui/src/features/gallery/records'
import { alreadyMade } from '../packages/ui/src/features/new/already-made'
import { record } from './app'

/** What New finds back while someone types. */

const GALLERY = [
    'A red canoe on a misty lake',
    'A lake in the mountains',
    'Red tulips in a vase',
    'An old tram in Lisbon',
].map((prompt) => toCreation(record(prompt, { prompt })))

const found = (text: string) => alreadyMade(text, GALLERY).map(({ prompt }) => prompt)

test('one word in common is enough while nothing has more', () => {
    expect(found('lake')).toEqual(['A red canoe on a misty lake', 'A lake in the mountains'])
    expect(found('two canoes')).toEqual(['A red canoe on a misty lake'])
})

test('one word in common is a coincidence next to a picture with two', () => {
    expect(found('a red boat on a lake')).toEqual(['A red canoe on a misty lake'])
})

test('words about nothing find nothing', () => {
    expect(found('')).toEqual([])
    expect(found('the one with some')).toEqual([])
})
