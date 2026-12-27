import { expect, test } from 'vitest'

import { offersOf } from '../packages/ui/src/features/create/catalog'
import { IMAGE_MODELS } from '../packages/ui/src/features/create/catalog/image-models'
import { costOf, image, resold, video } from './catalog-cost'

// What the vendors that bill by token, tier or reference publish for a run.

test('MiniMax H3 Image edits match the per-reference figures MiniMax publishes', () => {
    const h3 = image('minimax-h3-image')
    expect(costOf(h3, { resolution: '2K' })).toBeCloseTo(0.02333, 5)
    expect(costOf(h3, { resolution: '2K' }, 1)).toBeCloseTo(0.02658, 5)
    expect(costOf(h3, { resolution: '2K' }, 3)).toBeCloseTo(0.04177, 5)
    expect(costOf(image('minimax-h3-image-highspeed'), { resolution: '4K' }, 3)).toBeCloseTo(
        0.15407,
        5,
    )
})

test('Ideogram 4.6 matches its per-tier rates, with source images where they differ', () => {
    const model = image('ideogram-v4-6')
    expect(costOf(model, { resolution: '1K', quality: 'low' })).toBe(0.03)
    expect(costOf(model, { resolution: '2K', quality: 'medium' })).toBe(0.06)
    expect(costOf(model, { resolution: '2K', quality: 'high' })).toBe(0.1)
    expect(costOf(model, { resolution: '4K', quality: 'high' })).toBe(0.2)
    expect(costOf(model, { resolution: '2K', quality: 'high' }, 1)).toBe(0.22)
    expect(costOf(model, { resolution: '4K', quality: 'medium' }, 2)).toBe(0.2)
    expect(costOf(model, { resolution: '4K', quality: 'high' }, 1)).toBe(0.6)
})

test('Kling Image 4.0 bills references once per task, as its own example does', () => {
    const model = image('kling-image-4')
    expect(costOf(model, { resolution: '2K' })).toBe(0.063)
    expect(costOf(model, { resolution: '8K' })).toBe(0.157)
    // Kling's example: three references and four 2K images.
    expect(costOf(model, { resolution: '2K', outputCount: 4 }, 3)).toBeCloseTo(0.261, 8)
})

test('Seedream 5.5 adds its per-reference charge to the pixel band', () => {
    const model = image('seedream-5-5')
    expect(costOf(model, { resolution: '1K' })).toBe(0.02)
    expect(costOf(model, { resolution: '2K' }, 2)).toBeCloseTo(0.051, 8)
})

test('Seedance 2.5 and Kling 4.0 price their new top tiers per second', () => {
    expect(costOf(video('seedance-2-5'), { resolution: '4K', aspectRatio: '16:9' })).toBeCloseTo(
        4.57,
        8,
    )
    expect(costOf(video('seedance-2-5'), { resolution: '1080p', aspectRatio: '16:9' })).toBeCloseTo(
        2.845,
        8,
    )
    expect(costOf(video('kling-4-0'), { resolution: '4K', aspectRatio: '16:9' })).toBeCloseTo(
        2.745,
        8,
    )
})

test('MiniMax H3 bills stills past the free allowance once per run', () => {
    const lite = video('minimax-h3-lite')
    expect(costOf(lite, { resolution: '480p', durationSeconds: 10 }, 5)).toBeCloseTo(0.25, 8)
    expect(costOf(lite, { resolution: '480p', durationSeconds: 10 }, 9)).toBeCloseTo(0.33, 8)
    // Max allows two free stills, at a higher rate past them.
    expect(costOf(video('minimax-h3-max'), { resolution: '768p' }, 4)).toBeCloseTo(0.548, 8)
})

test('Seedance 2.0 Fast and Mini and 2.6 Flash match the totals BytePlus publishes for 5 seconds', () => {
    const wide = { aspectRatio: '16:9' } as const

    expect(costOf(video('seedance-2-0-fast'), { ...wide, resolution: '480p' })).toBeCloseTo(0.28, 2)
    expect(costOf(video('seedance-2-0-fast'), { ...wide, resolution: '720p' })).toBeCloseTo(0.6, 1)
    expect(costOf(video('seedance-2-0-mini'), { ...wide, resolution: '480p' })).toBeCloseTo(0.18, 2)
    expect(costOf(video('seedance-2-0-mini'), { ...wide, resolution: '720p' })).toBeCloseTo(0.38, 2)
    expect(costOf(video('seedance-2-6-flash'), { ...wide, resolution: '1080p' })).toBeCloseTo(
        1.02,
        2,
    )
})

test('Grok bills edits at medium quality, plus a cent per source image', () => {
    const drawing = image('grok-imagine-image-2')
    expect(costOf(drawing, { resolution: '1K' })).toBeCloseTo(0.04, 8)
    expect(costOf(drawing, { resolution: '2K' })).toBeCloseTo(0.06, 8)
    expect(costOf(drawing, { resolution: '1K' }, 1)).toBeCloseTo(0.07, 8)
    // Two source images, billed once for the request, and three 2K edits.
    expect(costOf(drawing, { resolution: '2K', outputCount: 3 }, 2)).toBeCloseTo(0.26, 8)

    const clip = video('grok-imagine-video-1-5')
    expect(costOf(clip, { resolution: '1080p' })).toBeCloseTo(1.25, 8)
    expect(costOf(clip, { resolution: '1080p' }, 1)).toBeCloseTo(1.26, 8)
})

test('MAI-Image-2.7 bills 1,024 tokens for the picture and for each reference', () => {
    expect(costOf(image('mai-image-2-7'), {})).toBeCloseTo(0.034816, 8)
    expect(costOf(image('mai-image-2-7'), {}, 2)).toBeCloseTo(0.0512, 8)
    expect(costOf(image('mai-image-2-7-flash'), {})).toBeCloseTo(0.01024, 8)
})

test('Ideogram 4.5 asks more for source images at high quality only', () => {
    const model = image('ideogram-v4-5')
    expect(costOf(model, { quality: 'medium' }, 1)).toBe(0.06)
    expect(costOf(model, { quality: 'high' })).toBe(0.1)
    expect(costOf(model, { quality: 'high' }, 1)).toBe(0.22)
})

test('a reseller is priced at its own rate', () => {
    // FLUX.2 [flex] is $0.06 a megapixel on OpenRouter and $0.05 at the maker.
    expect(costOf(image('flux-2-flex'), {}, 1)).toBeCloseTo(0.1, 8)
    expect(costOf(resold(image('flux-2-flex'), 'openrouter'), {}, 1)).toBeCloseTo(0.12, 8)
    // ByteDance gives the first Seedream 5.0 Pro reference away. OpenRouter does not.
    expect(costOf(image('seedream-5-pro'), {}, 1)).toBeCloseTo(0.045, 8)
    expect(costOf(resold(image('seedream-5-pro'), 'openrouter'), {}, 1)).toBeCloseTo(0.048, 8)
    // Kling 3.0 runs without sound, for which Runway asks a third less.
    expect(costOf(resold(video('kling-3-0'), 'runway'), { resolution: '1080p' })).toBeCloseTo(
        0.6,
        8,
    )
    expect(costOf(resold(image('ideogram-v4-5'), 'runway'), { quality: 'high' })).toBe(0.25)
})

test('a reseller gets one request per image, and each one pays for its own source images', () => {
    const listed = IMAGE_MODELS.flatMap((model) =>
        offersOf(model).filter(({ listingId }) => listingId !== undefined),
    )
    expect(listed).not.toHaveLength(0)
    for (const { model, via } of listed) {
        const settings = { resolution: model.resolutions[0], quality: 'high' }
        expect(
            costOf(model, { ...settings, outputCount: 4 }, 2),
            `${model.name} via ${via}`,
        ).toBeCloseTo(4 * costOf(model, settings, 2), 8)
    }
})

test('Riverflow 2.7 Pro and mischief 2 cost what OpenRouter lists', () => {
    const riverflow = image('riverflow-2-7-pro')
    expect(costOf(riverflow, { resolution: '1K' })).toBe(0.13)
    expect(costOf(riverflow, { resolution: '4K', outputCount: 2 }, 3)).toBeCloseTo(0.34, 8)
    expect(costOf(video('mischief-2'), { resolution: '768p', durationSeconds: 15 })).toBeCloseTo(
        0.3,
        8,
    )
})
