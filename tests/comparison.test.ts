import { afterEach, expect, test, vi } from 'vitest'

import {
    bestOffer,
    defaultModel,
    findModel,
    isImageModel,
    type ImageModel,
    type Offer,
} from '../packages/ui/src/features/create/catalog'
import { toggled } from '../packages/ui/src/features/create/comparison'
import { runsFor } from '../packages/ui/src/features/create/run-inputs'
import { nearestShape } from '../packages/ui/src/features/create/settings/nearest-shape'
import { defaultModeSettings } from '../packages/ui/src/features/create/settings/reconcile'
import type { ComposerSource } from '../packages/ui/src/features/create/source'
import { referenceImage } from './model-request'

/** One prompt on several models, and a composer that starts from a picture. */

const SETTINGS = defaultModeSettings('image')

function model(id: string): ImageModel {
    const found = findModel('image', id)

    if (found === undefined || !isImageModel(found)) {
        throw new Error(`Test fixture missing model ${id}`)
    }

    return found
}

const offer = (id: string): Offer => bestOffer(model(id), new Set())

/** A model with a few shapes, as older ones have. */
const SQUARISH: ImageModel = {
    ...model('nano-banana-3'),
    id: 'squarish',
    aspectRatios: ['1:1', '3:2', '2:3'],
}

const SOURCE: ComposerSource = {
    file: referenceImage(),
    mode: 'image',
    parentId: 'second',
    rootId: 'first',
    version: 3,
    settings: {},
}

afterEach(() => {
    vi.unstubAllGlobals()
})

test('up to four models are compared, and the last one stays', () => {
    expect(toggled(['a'], 'b')).toEqual(['a', 'b'])
    expect(toggled(['a', 'b'], 'a')).toEqual(['b'])
    expect(toggled(['a'], 'a')).toEqual(['a'])
    expect(toggled(['a', 'b', 'c', 'd'], 'e')).toEqual(['a', 'b', 'c', 'd'])
})

test('a model without the chosen shape gets its nearest', () => {
    expect(nearestShape({ ...SETTINGS, aspectRatio: '16:9' }, SQUARISH).aspectRatio).toBe('3:2')
    expect(nearestShape({ ...SETTINGS, aspectRatio: '9:16' }, SQUARISH).aspectRatio).toBe('2:3')
})

test('a model that takes any shape keeps the exact one of the first picture', () => {
    expect(
        nearestShape({ ...SETTINGS, aspectRatio: '880:1184' }, model('gpt-image-2.6-flare'))
            .aspectRatio,
    ).toBe('880:1184')
})

test('a model without the chosen size gets its nearest', () => {
    // FLUX 1.1 [pro] stops at 1K, Nano Banana Pro at 4K.
    expect(nearestShape({ ...SETTINGS, resolution: '4K' }, model('flux-pro-1-1')).resolution).toBe(
        '1K',
    )
    expect(
        nearestShape({ ...SETTINGS, resolution: '8K' }, model('nano-banana-pro')).resolution,
    ).toBe('4K')
})

test('compared runs share an id and make one picture each', async () => {
    const runs = await runsFor([offer('nano-banana-3'), { via: 'google', model: SQUARISH }], {
        prompt: 'a lighthouse',
        settings: { ...SETTINGS, aspectRatio: '16:9', outputCount: 4 },
        assets: [],
    })

    expect(runs.map((run) => [run.model.id, run.settings.aspectRatio])).toEqual([
        ['nano-banana-3', '16:9'],
        ['squarish', '3:2'],
    ])
    expect(runs.map((run) => run.settings.outputCount)).toEqual([1, 1])
    expect(runs[0]?.compareId).toBeDefined()
    expect(new Set(runs.map((run) => run.compareId)).size).toBe(1)
})

test('a single run keeps the count and carries no shared id', async () => {
    const [run] = await runsFor([offer('nano-banana-3')], {
        prompt: 'a lighthouse',
        settings: { ...SETTINGS, outputCount: 4 },
        assets: [],
    })

    expect(run?.settings.outputCount).toBe(4)
    expect(run?.compareId).toBeUndefined()
})

test('an edit sends the picture first and becomes its next version', async () => {
    const [run] = await runsFor([offer('nano-banana-3')], {
        prompt: 'make it night',
        settings: SETTINGS,
        assets: [],
        source: SOURCE,
    })

    expect(run).toMatchObject({ parentId: 'second', rootId: 'first', version: 3 })
    expect(run?.references).toEqual([SOURCE.file])
})

test('a clip starts from the picture as its first frame', async () => {
    const [run] = await runsFor([bestOffer(defaultModel('video'), new Set())], {
        prompt: 'the light turns',
        settings: defaultModeSettings('video'),
        assets: [],
        source: SOURCE,
    })

    expect(run?.firstFrame).toBe(SOURCE.file)
    expect(run?.references).toEqual([])
})

test('a clip on a model without frames takes the picture as its first reference', async () => {
    const muse = findModel('video', 'muse-video-2')

    if (muse === undefined) {
        throw new Error('Test fixture missing Muse Video 2')
    }

    const [run] = await runsFor([bestOffer(muse, new Set())], {
        prompt: 'the light turns',
        settings: defaultModeSettings('video'),
        assets: [],
        source: SOURCE,
    })

    expect(run?.firstFrame).toBeUndefined()
    expect(run?.references).toEqual([SOURCE.file])
})

test.each([
    ['a JPEG', 255, 'image/jpeg'],
    ['a PNG when some of it is see-through', 254, 'image/png'],
])('a model that cannot read a picture gets %s', async (_what, alpha, format) => {
    vi.stubGlobal('createImageBitmap', () =>
        Promise.resolve({ width: 2, height: 1, close: () => null }),
    )
    vi.stubGlobal(
        'OffscreenCanvas',
        class {
            getContext = () => ({
                drawImage: () => null,
                getImageData: () => ({ data: Uint8ClampedArray.of(0, 0, 0, 255, 0, 0, 0, alpha) }),
            })
            convertToBlob = ({ type }: ImageEncodeOptions) =>
                Promise.resolve(new Blob(['drawn'], { type: type ?? '' }))
        },
    )

    const file = new File(['webp'], 'made earlier', { type: 'image/webp' })
    const runs = await runsFor([offer('nano-banana-3'), offer('mai-image-2-7')], {
        prompt: 'make it night',
        settings: SETTINGS,
        assets: [{ id: 'a', name: 'a', previewUrl: '', file, slot: 'reference' }],
        source: { ...SOURCE, file },
    })

    const types = runs.map(({ references }) => references.map(({ type }) => type))
    // MAI-Image-2.7 reads JPEG and PNG only.
    expect(types).toEqual([
        ['image/webp', 'image/webp'],
        [format, format],
    ])
})
