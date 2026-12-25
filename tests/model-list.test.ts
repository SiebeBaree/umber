import { expect, test } from 'vitest'

import {
    defaultModel,
    offerFor,
    PICKS,
    type Model,
} from '../packages/ui/src/features/create/catalog'
import { listModels } from '../packages/ui/src/features/create/model-list'
import { modelFor } from '../packages/ui/src/features/create/settings/reconcile'

const NO_KEYS: ReadonlySet<string> = new Set()
const GOOGLE: ReadonlySet<string> = new Set(['google'])

function list(view: Partial<Parameters<typeof listModels>[0]> = {}) {
    return listModels({ mode: 'image', query: '', connected: NO_KEYS, recent: [], ...view })
}

const ids = (view?: Parameters<typeof list>[0]) => list(view).map(({ model }) => model.id)

test('the picks come first, then what was used last, and every model once', () => {
    const [pick = ''] = PICKS.image.ids
    const listed = ids({ recent: ['recraft-v3', pick] })

    expect(listed.slice(0, PICKS.image.ids.length + 1)).toEqual([...PICKS.image.ids, 'recraft-v3'])
    expect(new Set(listed).size).toBe(listed.length)
})

test('nothing is locked before there is a key', () => {
    expect(list().some(({ isLocked }) => isLocked)).toBe(false)
})

test('what the keys can run comes before what they cannot', () => {
    const locked = list({ connected: GOOGLE }).map(({ isLocked }) => isLocked)

    expect(new Set(locked)).toEqual(new Set([false, true]))
    expect(locked).toEqual(locked.toSorted((a, b) => Number(a) - Number(b)))
})

test('a search looks at the model, its maker and its job', () => {
    expect(ids({ query: 'banana pro' })).toContain('nano-banana-pro')
    expect(ids({ query: 'google' })).toContain('nano-banana-3')
    expect(ids({ query: 'PHOTOS' })).toContain('nano-banana-3')
    expect(ids({ query: 'no such thing' })).toEqual([])
})

test('a chosen model the keys cannot run gives way to one they can', () => {
    const runsOnGoogle = (model: Model) => offerFor(model, GOOGLE) !== undefined

    expect(modelFor('image', 'gpt-image-2', NO_KEYS).id).toBe('gpt-image-2')
    expect(modelFor('image', 'nano-banana-pro', GOOGLE).id).toBe('nano-banana-pro')
    expect(runsOnGoogle(modelFor('image', 'gpt-image-2', GOOGLE))).toBe(true)
    expect(modelFor('image', 'gone-from-the-catalog', NO_KEYS)).toBe(defaultModel('image'))
})
