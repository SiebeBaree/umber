import { beforeEach, expect, test } from 'vitest'

import { bestOffer, IMAGE_MODELS } from '../packages/ui/src/features/create/catalog'
import { matchImageRatio } from '../packages/ui/src/features/create/first-image-ratio'
import {
    clearCreations,
    deleteCreations,
    listUsage,
    saveCreations,
    type CreationRecord,
} from '../packages/ui/src/features/gallery/creations-db'
import { summarizeUsage } from '../packages/ui/src/features/usage/usage-summary'

function model(id: string) {
    const found = IMAGE_MODELS.find((candidate) => candidate.id === id)
    if (found === undefined) throw new Error(`Missing model ${id}`)
    return found
}
const now = new Date(2026, 8, 21, 12).getTime()
const original: CreationRecord = {
    id: 'original',
    prompt: 'A landscape',
    modelId: 'gpt-image-2',
    modelName: 'GPT Image 2',
    providerId: 'openai',
    ratio: '16:9',
    resolution: '2K',
    quality: 'high',
    createdAt: now,
    image: new Blob(['image'], { type: 'image/png' }),
    estimatedCost: 0.2,
    generationMs: 8000,
}
beforeEach(async () => {
    await clearCreations()
})

test('first image preserves supported shapes and rejects incompatible fixed sizes', () => {
    expect(matchImageRatio(1920, 1080, model('nano-banana'))).toBe('16:9')
    expect(matchImageRatio(1800, 1200, model('ideogram-v4-5'))).toBe('1800:1200')
    expect(() => matchImageRatio(7000, 1000, model('ideogram-v4-5'))).toThrow('cannot preserve')
    expect(matchImageRatio(1801, 1200, model('ideogram-v4-6'))).toBe('1801:1200')
    expect(matchImageRatio(1800, 1200, model('ideogram-v4-6'))).toBe('3:2')
    expect(matchImageRatio(1004, 1000, model('gpt-image-2'))).toBe('1004:1000')
    expect(matchImageRatio(1200, 1000, model('gpt-image-2'))).toBe('1200:1000')
    expect(() => matchImageRatio(4000, 500, model('gpt-image-2'))).toThrow('cannot preserve')
    expect(() => matchImageRatio(0, 100, model('gpt-image-2'))).toThrow('dimensions')
})

test('a free shape is only kept where the seller draws it', () => {
    const sold = (id: string, via: string) => bestOffer(model(id), new Set([via])).model
    expect(matchImageRatio(1004, 1000, sold('gpt-image-2', 'openrouter'))).toBe('1004:1000')
    expect(matchImageRatio(1004, 1000, sold('flux-2-pro', 'openrouter'))).toBe('1004:1000')
    // Runway has a list of sizes for Ideogram, unlike Ideogram itself.
    for (const id of ['ideogram-v4-5', 'ideogram-v4-6']) {
        expect(() => matchImageRatio(1004, 1000, sold(id, 'runway'))).toThrow('cannot preserve')
        expect(matchImageRatio(1080, 1350, sold(id, 'runway'))).toBe('4:5')
        expect(matchImageRatio(1920, 1080, sold(id, 'runway'))).toBe('16:9')
    }
})

test('usage survives gallery deletion and is removed by erase all data', async () => {
    await saveCreations([original])
    await deleteCreations([original.id])
    const usage = await listUsage()
    expect(usage).toHaveLength(1)
    expect(usage[0]).not.toHaveProperty('image')
    await clearCreations()
    expect(await listUsage()).toEqual([])
})

test('usage includes local period boundaries, excludes future records and distinguishes missing costs', () => {
    const start = new Date(2026, 8, 15).getTime()
    const records = [
        original,
        {
            ...original,
            id: 'boundary',
            createdAt: start,
            estimatedCost: null,
            generationMs: undefined,
        },
        { ...original, id: 'too-old', createdAt: start - 1 },
        { ...original, id: 'future', createdAt: now + 1 },
    ]
    const summary = summarizeUsage(records, '7', now)
    expect(summary).toMatchObject({ count: 2, cost: 0.2, unknown: 1, averageMs: 8000 })
    expect(summary.buckets).toHaveLength(7)
    expect(summary.models[0]?.[1]).toMatchObject({ count: 2, unknown: 1 })
    expect(summarizeUsage([], '30', now).averageMs).toBeNull()
    expect(summarizeUsage(records, '365', now).count).toBe(3)
})

test('edits of older versions receive distinct numbers even after deleting newer images', async () => {
    await saveCreations([original])
    const edit = { ...original, rootId: original.id, parentId: original.id, version: 2 }
    const [second, third] = await Promise.all([
        saveCreations([{ ...edit, id: 'second' }]),
        saveCreations([{ ...edit, id: 'third' }]),
    ])
    expect(second[0]?.version).toBe(2)
    expect(third[0]?.version).toBe(3)
    await deleteCreations(['third'])
    const fourth = await saveCreations([{ ...edit, id: 'fourth' }])
    expect(fourth[0]?.version).toBe(4)
})
