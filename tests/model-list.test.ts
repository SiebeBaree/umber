import { expect, test } from 'vitest'

import {
    defaultModel,
    IMAGE_MODELS,
    offerFor,
    PICKS,
    VIDEO_MODELS,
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

const shown = (view?: Parameters<typeof list>[0]) =>
    list(view).flatMap(({ isOlder, model }) => (isOlder ? [] : model))

const VERSION = /v?(\d+(?:\.\d+)?)/iu

/** "GPT Image Flare" for every GPT Image Flare there is. */
const lineOf = ({ name, provider }: Model) =>
    `${provider} ${name.replace(VERSION, '').replaceAll(/[^a-z]/giu, '')}`
const versionOf = ({ name }: Model) => Number(VERSION.exec(name)?.[1] ?? 0)

test('of every line only the latest version is not folded away', () => {
    for (const mode of ['image', 'video'] as const) {
        for (const model of shown({ mode })) {
            const versions = list({ mode })
                .map((each) => each.model)
                .filter((other) => lineOf(other) === lineOf(model))
                .map((other) => versionOf(other))
            expect(versionOf(model), model.name).toBe(Math.max(...versions))
        }
    }
})

test('a model stays out when the keys run nothing that came after it', () => {
    const ran = shown({ connected: GOOGLE }).filter((model) => offerFor(model, GOOGLE))

    expect(ran.map(({ id }) => id)).toEqual(['nano-banana-3'])
    expect(ids()).toHaveLength(IMAGE_MODELS.length)
})

test('what comes after a model is there, of the same maker, and not something before it', () => {
    const all = [...IMAGE_MODELS, ...VIDEO_MODELS]

    for (const { id, provider, releasedOn, succeededBy } of all) {
        if (succeededBy !== undefined) {
            const passed = new Set([id])
            let next = all.find((model) => model.id === succeededBy)
            expect(next, `${id} on ${releasedOn}`).toBeDefined()

            while (next !== undefined) {
                expect(next.provider, id).toBe(provider)
                expect(passed.has(next.id), id).toBe(false)
                passed.add(next.id)
                const { succeededBy: after } = next
                next = all.find((model) => model.id === after)
            }
        }
    }
})
