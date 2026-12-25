import { expect, test } from 'vitest'

import type { Creation } from '../packages/ui/src/features/gallery/records'
import {
    knownWords,
    matchesSearch,
    parseSearch,
} from '../packages/ui/src/features/gallery/search-query'

/** A Tuesday. */
const NOW = new Date(2026, 11, 22, 15).getTime()

function creation(id: string, details: Partial<Creation> = {}): Creation {
    return {
        id,
        kind: 'image',
        prompt: 'a white fox asleep in fresh snow',
        ratio: '1:1',
        modelId: 'nano-banana-3',
        modelName: 'Nano Banana 3',
        providerId: 'google',
        via: 'google',
        createdAt: NOW,
        image: new Blob([id], { type: 'image/png' }),
        ...details,
    }
}

const WALL = [
    creation('fox'),
    creation('tall', { ratio: '9:16', createdAt: new Date(2026, 11, 21, 23, 59).getTime() }),
    creation('clip', {
        kind: 'video',
        prompt: 'koi turning in clear water',
        modelName: 'Kling 4.5',
        providerId: 'kuaishou',
        ratio: '16:9',
        createdAt: new Date(2026, 11, 18).getTime(),
    }),
    creation('kept', {
        prompt: 'a pier in fog',
        modelName: 'Nano Banana',
        favorite: true,
        folder: 'Client Noor',
        createdAt: new Date(2026, 10, 30).getTime(),
    }),
]

function found(text: string): readonly string[] {
    const query = parseSearch(text, knownWords(WALL, NOW))

    return WALL.filter((item) => matchesSearch(item, query)).map(({ id }) => id)
}

function filtersIn(text: string): readonly string[] {
    return parseSearch(text, knownWords(WALL, NOW)).filters.map(({ phrase }) => phrase)
}

test.each([
    ['', ['fox', 'tall', 'clip', 'kept']],
    ['FOX', ['fox', 'tall']],
    ['vertical', ['tall']],
    ['videos', ['clip']],
    ['wide kling', ['clip']],
    ['today', ['fox']],
    ['yesterday', ['tall']],
    // The week before this one, Monday to Sunday.
    ['last week', ['clip']],
    ['this month', ['fox', 'tall', 'clip']],
    ['favorites', ['kept']],
    ['client noor', ['kept']],
    ['google fog', ['kept']],
    ['fox video', []],
])('%j finds %j', (text, ids) => {
    expect(found(text)).toEqual(ids)
})

test('filters of one kind widen each other', () => {
    expect(found('vertical wide')).toEqual(['tall', 'clip'])
    expect(found('image video fox')).toEqual(['fox', 'tall'])
})

test('a half typed filter already finds what the finished one will', () => {
    expect(found('vert')).toEqual(['tall'])
    expect(found('last we')).toEqual(['clip'])
    expect(found('client n')).toEqual(['kept'])
    // Only the end of the text is still being typed.
    expect(found('vert fox')).toEqual([])
})

test('a longer name wins over the words inside it', () => {
    expect(filtersIn('fox  Nano Banana 3 last week')).toEqual(['nano banana 3', 'last week'])
    expect(found('nano banana 3')).toEqual(['fox', 'tall'])
    // The start of a model name is every model that begins with it.
    expect(found('nano banana')).toEqual(['fox', 'tall', 'kept'])
})

test('a change is found by what its first version was asked for', () => {
    const change = creation('night', { prompt: 'make it night' })
    const query = parseSearch('fox night', [])

    expect(matchesSearch(change, query)).toBe(false)
    expect(matchesSearch(change, query, 'a white fox asleep in fresh snow')).toBe(true)
})

test('a word that only contains a filter is not one', () => {
    expect(filtersIn('imagery widescreen')).toEqual([])
})
