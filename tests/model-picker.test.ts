import { expect, test } from 'vitest'

import {
    defaultModel,
    offerFor,
    PICKS,
    type Model,
} from '../packages/ui/src/features/create/catalog'
import { pickerGroups, type PickerView } from '../packages/ui/src/features/create/picker/groups'
import { modelFor } from '../packages/ui/src/features/create/settings/reconcile'

const NO_KEYS: ReadonlySet<string> = new Set()
const GOOGLE: ReadonlySet<string> = new Set(['google'])

function groups(view: Partial<PickerView> = {}) {
    return pickerGroups({
        mode: 'image',
        query: '',
        connected: NO_KEYS,
        starred: new Set(),
        recent: [],
        ...view,
    })
}

test('the picks come first, each with what it is good at', () => {
    const [picks] = groups()

    expect(picks?.title).toBe('Picks')
    expect(picks?.rows.map(({ model }) => model.id)).toEqual(PICKS.image.ids)
    expect(picks?.rows.every(({ job }) => job !== undefined)).toBe(true)
})

test('pinned and recent models are listed once, and only when there are any', () => {
    expect(groups().some(({ title }) => title === 'Yours')).toBe(false)

    const yours = groups({
        starred: new Set(['imagen-4', 'nano-banana-pro']),
        recent: ['nano-banana-pro', 'gpt-image-1-5', PICKS.image.ids[0] ?? ''],
    }).find(({ title }) => title === 'Yours')
    const ids = yours?.rows.map(({ model }) => model.id) ?? []

    expect(ids).toContain('nano-banana-pro')
    expect(ids.at(-1)).toBe('gpt-image-1-5')
    // A pick has its place at the top already.
    expect(ids).not.toContain(PICKS.image.ids[0])
    expect(new Set(ids).size).toBe(ids.length)
})

test('nothing is locked before there is a key', () => {
    expect(
        groups()
            .flatMap(({ rows }) => rows)
            .some(({ locked }) => locked),
    ).toBe(false)
})

test('what the keys can run comes before what they cannot', () => {
    for (const { rows } of groups({ connected: GOOGLE })) {
        const locked = rows.map((row) => row.locked)

        expect(locked).toEqual(locked.toSorted((a, b) => Number(a) - Number(b)))
    }

    expect(groups({ connected: GOOGLE })[1]?.title).toBe('Google')
})

test('a search looks at the model, its maker and its job', () => {
    const found = (query: string) =>
        groups({ query }).flatMap(({ rows }) => rows.map(({ model }) => model.id))

    expect(found('banana pro')).toContain('nano-banana-pro')
    expect(found('google')).toContain('nano-banana-3')
    expect(found('PHOTOS')).toContain('nano-banana-3')
    expect(found('no such thing')).toEqual([])
})

test('a chosen model the keys cannot run gives way to one they can', () => {
    const runsOnGoogle = (model: Model) => offerFor(model, GOOGLE) !== undefined

    expect(modelFor('image', 'gpt-image-2', NO_KEYS).id).toBe('gpt-image-2')
    expect(modelFor('image', 'nano-banana-pro', GOOGLE).id).toBe('nano-banana-pro')
    expect(runsOnGoogle(modelFor('image', 'gpt-image-2', GOOGLE))).toBe(true)
    expect(modelFor('image', 'gone-from-the-catalog', NO_KEYS)).toBe(defaultModel('image'))
})
