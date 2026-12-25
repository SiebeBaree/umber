import { expect, test } from 'vitest'

import {
    fitAssets,
    intakeSlot,
    placed,
    type AssetSlot,
    type ComposerAsset,
} from '../packages/ui/src/features/create/asset-fit'
// Reached by path rather than through `@umber/ui`: these are internals of the
// create feature, and unit-testing them should not force them into the
// package's public surface.
import {
    findModel,
    IMAGE_MODELS,
    VIDEO_MODELS,
    type Model,
} from '../packages/ui/src/features/create/catalog'
import { roomFor } from '../packages/ui/src/features/create/source'

function model(mode: 'image' | 'video', id: string): Model {
    const found = findModel(mode, id)

    if (found === undefined) {
        throw new Error(`Test fixture missing model ${id}`)
    }

    return found
}

let nextId = 0

function asset(slot: AssetSlot): ComposerAsset {
    nextId += 1

    return {
        id: `asset-${nextId}`,
        file: new File([''], `file-${nextId}.png`, { type: 'image/png' }),
        slot,
    }
}

function room(mode: 'image' | 'video', id: string, hasSource = false) {
    return roomFor(model(mode, id), hasSource)
}

test('every image model declares its reference rule coherently', () => {
    for (const entry of IMAGE_MODELS) {
        expect(entry.references.max).toBeGreaterThanOrEqual(0)

        if (entry.references.max > 0) {
            // What a model cannot read is sent to it as a PNG.
            expect(entry.references.types).toContain('image/png')
        }
    }
})

test('every video model declares types for its asset slots', () => {
    for (const entry of VIDEO_MODELS) {
        const { firstFrame, lastFrame, referenceImages, types } = entry.assets

        if (firstFrame !== false || lastFrame || referenceImages > 0) {
            expect(types, entry.name).toContain('image/png')
        }
    }
})

test('a set inside the limit passes through untouched', () => {
    const assets = [asset('reference'), asset('reference')]
    const fit = fitAssets(assets, room('image', 'nano-banana'))

    expect(fit.kept).toBe(assets)
    expect(fit.notice).toBeNull()
})

test('references over the limit are trimmed and said out loud', () => {
    const assets = [asset('reference'), asset('reference'), asset('reference'), asset('reference')]
    const fit = fitAssets(assets, room('image', 'nano-banana'))

    expect(fit.kept).toHaveLength(3)
    expect(fit.notice).toContain('Removed 1 picture')
    expect(fit.notice).toContain('takes 3')
})

test('a model that takes no references clears the strip', () => {
    const assets = [asset('reference')]
    const fit = fitAssets(assets, room('image', 'ideogram-v4'))

    expect(fit.kept).toHaveLength(0)
    expect(fit.notice).toContain('takes no pictures')
})

test('frames collapse into references on an image model', () => {
    const assets = [asset('start'), asset('end')]
    const fit = fitAssets(assets, room('image', 'gpt-image-2'))

    expect(fit.kept).toHaveLength(2)
    expect(fit.kept.every((kept) => kept.slot === 'reference')).toBe(true)
})

test('the end frame is dropped for a model without one', () => {
    // Grok Imagine Video 1.5 Lite takes a start frame only.
    const assets = [asset('start'), asset('end')]
    const fit = fitAssets(assets, room('video', 'grok-imagine-video-1-5-lite'))

    expect(fit.kept).toHaveLength(1)
    expect(fit.kept[0]?.slot).toBe('start')
    expect(fit.notice).toContain('last frame')
})

test('the end frame survives a switch between models that both take one', () => {
    const assets = [asset('start'), asset('end')]
    const fit = fitAssets(assets, room('video', 'kling-2-6'))

    expect(fit.kept).toBe(assets)
    expect(fit.notice).toBeNull()
})

test('a reference becomes the start frame rather than being dropped', () => {
    // Kling 2.6 takes frames and no reference images: image-mode references
    // arriving here should keep their meaning of "ground the run on this".
    const assets = [asset('reference'), asset('reference')]
    const fit = fitAssets(assets, room('video', 'kling-2-6'))

    expect(fit.kept).toHaveLength(1)
    expect(fit.kept[0]?.slot).toBe('start')
    expect(fit.notice).toContain('first frame')
})

test('pasted and dropped files land as references when the model takes them', () => {
    expect(intakeSlot(room('image', 'nano-banana'))).toBe('reference')
    // Kling 4.0 has frame slots too; references still win as the default.
    expect(intakeSlot(room('video', 'kling-4-0'))).toBe('reference')
})

test('pasted and dropped files land in the start frame on a frames-only model', () => {
    expect(intakeSlot(room('video', 'kling-2-6'))).toBe('start')
})

test('a model that takes no files gets no intake slot', () => {
    expect(intakeSlot(room('image', 'ideogram-v4'))).toBeNull()
})

test('video reference images are kept where the model takes them', () => {
    // Kling 4.0 takes reference images beside the frames.
    const assets = [asset('start'), asset('reference'), asset('reference')]
    const fit = fitAssets(assets, room('video', 'kling-4-0'))

    expect(fit.kept).toBe(assets)
    expect(fit.notice).toBeNull()
})

test('beside a picture that is the first frame already, files go to the last frame', () => {
    expect(intakeSlot(room('video', 'kling-2-6', true))).toBe('end')
    expect(intakeSlot(room('video', 'grok-imagine-video-1-5-lite', true))).toBeNull()

    // Nothing is promoted into a slot the picture holds.
    expect(fitAssets([asset('reference')], room('video', 'kling-2-6', true)).kept).toHaveLength(0)
})

test('of several files for one frame it says how many were kept', () => {
    const files = [asset('end').file, asset('end').file]
    const there = asset('end')
    const { next, notice } = placed([there], files, 'end', room('video', 'kling-2-6'))

    expect(next?.map(({ file }) => file)).toEqual([files[0]])
    expect(notice).toContain('Kept 1 of 2 pictures')
})
