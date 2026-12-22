import { describe, expect, test } from 'vitest'

import { offersOf, type AspectRatio } from '../packages/ui/src/features/create/catalog'
import { middleCrop } from '../packages/ui/src/features/templates/export-set'
import {
    PRODUCT_SHOTS,
    productPrompt,
} from '../packages/ui/src/features/templates/product/product-shots'
import { PLATFORMS, RECIPES } from '../packages/ui/src/features/templates/profile/platforms'
import { PICTURE_MODEL, PORTRAIT_MODEL } from '../packages/ui/src/features/templates/template-model'
import {
    shownRatio,
    withShot,
    type ShotPhoto,
} from '../packages/ui/src/features/templates/template-set'
import { sameBrief, type Brief } from '../packages/ui/src/features/templates/use-brief'
import {
    directionsOf,
    followUpsOf,
    heroOf,
    shownShots,
    websiteSet,
    websiteStage,
    withFollowUps,
    type WebsiteSet,
} from '../packages/ui/src/features/templates/website/website-set'
import {
    DIRECTIONS,
    directionPrompt,
    FOLLOW_UPS,
    followUpPrompt,
} from '../packages/ui/src/features/templates/website/website-shots'

/** The website and product templates: what they make, in which order, and at what size. */

const BRIEF: Brief = { text: 'Wooden toys, made in Ghent.', photos: [] }

/** Every waiting shot as if its picture just arrived. */
function landed(set: WebsiteSet): WebsiteSet {
    return set.shots.reduce(
        (current, { id }) =>
            withShot(current, id, (shot) => ({
                ...shot,
                photo: shot.photo ?? photoOf(shot.card, shot.scene),
            })),
        set,
    )
}

function photoOf(card: ShotPhoto['card'], scene: string): ShotPhoto {
    return {
        card,
        scene,
        file: new Blob([card.id], { type: 'image/png' }),
        image: {
            id: card.id,
            kind: 'image',
            prompt: scene,
            providerId: PICTURE_MODEL.provider,
            via: PICTURE_MODEL.provider,
            modelId: PICTURE_MODEL.id,
            modelName: PICTURE_MODEL.name,
            mediaType: 'image/png',
            ratio: card.ratio,
            url: `blob:${card.id}`,
            createdAt: 0,
        },
    }
}

function firstDirection(set: WebsiteSet): string {
    const [direction] = directionsOf(set)

    if (direction === undefined) {
        throw new Error('a website set starts with directions')
    }

    return direction.id
}

describe('a website set', () => {
    test('goes from three directions to a choice to the rest of the pictures', () => {
        const planned = websiteSet(BRIEF)
        const directions = landed(planned)
        const picked = { ...directions, picked: firstDirection(directions) }
        const following = withFollowUps(picked, picked.picked)

        expect(websiteStage(null, BRIEF)).toBe('start')
        expect(websiteStage(planned, BRIEF)).toBe('prompts')
        expect(websiteStage(directions, BRIEF)).toBe('pick')
        expect(websiteStage(picked, BRIEF)).toBe('follow')
        expect(websiteStage(following, BRIEF)).toBe('prompts')
        expect(websiteStage(landed(following), BRIEF)).toBe('done')
    })

    test('starts over once the sentence says something else', () => {
        const set = landed(websiteSet(BRIEF))

        expect(websiteStage(set, { ...BRIEF, text: 'A bakery.' })).toBe('start')
    })

    test('each direction keeps its own rest, made from that direction', () => {
        const directions = landed(websiteSet(BRIEF))
        const [first, second] = directionsOf(directions)

        if (first === undefined || second === undefined) {
            throw new Error('a website set starts with directions')
        }

        const set = withFollowUps({ ...directions, picked: first.id }, first.id)

        expect(followUpsOf(set).map((shot) => shot.card.id)).toEqual(
            FOLLOW_UPS.map((card) => card.id),
        )
        expect(followUpsOf(set).every((shot) => heroOf(set, shot)?.id === first.id)).toBe(true)

        const other = { ...set, picked: second.id }

        expect(shownShots(other)).toHaveLength(DIRECTIONS.length)
        expect(websiteStage(other, BRIEF)).toBe('follow')
    })
})

describe('briefs', () => {
    test('the same words around other pictures are another brief', () => {
        const photo = { id: 'a', url: 'blob:a', file: new File([], 'a.png') }

        expect(sameBrief(BRIEF, { text: ` ${BRIEF.text} `, photos: [] })).toBe(true)
        expect(sameBrief(BRIEF, { ...BRIEF, photos: [photo] })).toBe(false)
    })
})

describe('prompts', () => {
    test('style pictures are only mentioned when there are any', () => {
        expect(directionPrompt('A bakery.', 'A scene.', 0)).not.toContain('Image 1')
        expect(directionPrompt('A bakery.', 'A scene.', 2)).toContain('Images 1 to 2 have the look')
    })

    test('what the owner wrote is in every website prompt', () => {
        expect(directionPrompt('A bakery.', 'A scene.', 0)).toContain('A bakery.')
        expect(followUpPrompt('A bakery.', 'A scene.')).toContain('A bakery.')
    })

    test('a product prompt works with and without words', () => {
        expect(productPrompt('', 'A scene.', 1)).toMatch(/^Image 1 shows a product\.\n/u)
        expect(productPrompt('Oak stool.', 'A scene.', 3)).toMatch(
            /^Images 1 to 3 show one product from different sides\. In the seller's words: Oak stool\./u,
        )
    })
})

describe('sizes', () => {
    test('a crop is the largest middle part in the shape asked for', () => {
        expect(
            middleCrop({ width: 2752, height: 1536 }, { width: 1200, height: 630 }),
        ).toMatchObject({ x: 0, width: 2752 })
        expect(middleCrop({ width: 1000, height: 2000 }, { width: 512, height: 512 })).toEqual({
            x: 0,
            y: 500,
            width: 1000,
            height: 1000,
        })
    })

    test('every shop that sells the models takes the shapes and references asked for', () => {
        const pictures = [...DIRECTIONS, ...FOLLOW_UPS, ...PRODUCT_SHOTS].map((card) => card.ratio)
        const portraits = PLATFORMS.map((platform) => RECIPES[platform].ratio)
        const uses: readonly (readonly [typeof PICTURE_MODEL, readonly AspectRatio[]])[] = [
            [PICTURE_MODEL, pictures],
            [PORTRAIT_MODEL, portraits],
        ]

        for (const [model, ratios] of uses) {
            for (const offer of offersOf(model)) {
                expect(offer.model.aspectRatios).toEqual(expect.arrayContaining([...ratios]))
            }
        }
    })

    test('a tile shows the crop that is exported', () => {
        expect(FOLLOW_UPS.map((card) => shownRatio(card))).toEqual([
            '4:3',
            '4:3',
            '1200:630',
            '512:512',
        ])
    })
})
