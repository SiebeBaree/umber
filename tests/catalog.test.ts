import { expect, test } from 'vitest'

import {
    assetCapabilitiesOf,
    defaultModel,
    findModel,
    PICKS,
    runningOn,
    type Model,
} from '../packages/ui/src/features/create/catalog'
import { IMAGE_MODELS } from '../packages/ui/src/features/create/catalog/image-models'
import { VIDEO_MODELS } from '../packages/ui/src/features/create/catalog/video-models'
import { estimateCost } from '../packages/ui/src/features/create/pricing'
import {
    defaultModeSettings,
    reconcileToModel,
} from '../packages/ui/src/features/create/settings/reconcile'

const LISTED: readonly Model[] = [...IMAGE_MODELS, ...VIDEO_MODELS]

const idsOn = (today: string) => runningOn(IMAGE_MODELS, today).map(({ id }) => id)

test('a retiring model runs through its last day and is gone the day after', () => {
    expect(idsOn('2027-02-10')).toContain('gpt-image-2')
    expect(idsOn('2027-02-11')).not.toContain('gpt-image-2')
    expect(idsOn('2027-02-11')).toContain('nano-banana')
    expect(idsOn('2027-03-16')).not.toContain('nano-banana')
})

test('a retiring model points at one that stays', () => {
    for (const { name, retirement } of LISTED) {
        if (retirement === undefined) continue
        const next = LISTED.find(({ id }) => id === retirement.replacedBy)
        expect(next, name).toBeDefined()
        expect(next?.retirement, name).toBeUndefined()
    }
})

test.each(['image', 'video'] as const)(
    'the %s picks exist, say their job and show a price',
    (mode) => {
        const { ids } = PICKS[mode]
        expect(new Set(ids).size).toBe(4)
        for (const id of ids) {
            const model = findModel(mode, id)
            if (model === undefined) throw new Error(`No ${mode} model ${id}`)
            expect(model.bestFor, id).toBeDefined()
            const settings = reconcileToModel(defaultModeSettings(mode), model)
            expect(estimateCost(model, settings), id).toBeGreaterThan(0)
        }
        expect(defaultModel(mode).id).toBe(ids[0])
    },
)

test('a video model without frame slots takes its stills as references', () => {
    const muse = VIDEO_MODELS.find(({ id }) => id === 'muse-video-2')
    if (muse === undefined) throw new Error('No Muse Video 2 in the catalog')
    expect(assetCapabilitiesOf(muse)).toMatchObject({
        frames: false,
        lastFrame: false,
        maxReferences: 20,
    })
})
