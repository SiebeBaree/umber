import { describe, expect, test, vi } from 'vitest'

import { IMAGE_MODELS, offersOf } from '../packages/ui/src/features/create/catalog'
import { archiveName } from '../packages/ui/src/features/launch-kit/export-kit'
import { everySheet, shownSheets } from '../packages/ui/src/features/launch-kit/formats'
import {
    added,
    chosen,
    EMPTY_KIT,
    lookOf,
    made,
    MAX_BOARDS,
    moved,
    removed,
    renamed,
    reordered,
    withHeadline,
    withScene,
    type Board,
} from '../packages/ui/src/features/launch-kit/kit'
import { sceneOffer, sceneSettings } from '../packages/ui/src/features/launch-kit/scene'

const PHONE = { width: 1320, height: 2868 }
const TABLET = { width: 2064, height: 2752 }
const DESKTOP = { width: 2880, height: 1800 }

const image: ImageBitmap = { width: 1, height: 1, close: vi.fn<() => void>() }

function board(id: string, headline = ''): Board {
    return { ...PHONE, id, headline, image, name: `${id}.png`, pixels: [], url: `blob:${id}` }
}

const KIT = added({ ...EMPTY_KIT, name: 'Tideline' }, [board('a'), board('b'), board('c')])

function sizesOf(shots: Parameters<typeof everySheet>[0]) {
    return Object.fromEntries(
        everySheet(shots).map(({ path, size }) => [path, `${size.width}x${size.height}`]),
    )
}

describe('the export', () => {
    test('names and sizes every picture the way each store asks for it', () => {
        expect(sizesOf([PHONE, PHONE])).toEqual({
            'app-store/iphone-6.9/01': '1320x2868',
            'app-store/iphone-6.9/02': '1320x2868',
            'app-store/iphone-duo-outside/01': '1398x2034',
            'app-store/iphone-duo-outside/02': '1398x2034',
            'app-store/iphone-duo-inside/01': '2007x2853',
            'app-store/iphone-duo-inside/02': '2007x2853',
            'google-play/feature-graphic': '1024x500',
            'google-play/phone/01': '1080x1920',
            'google-play/phone/02': '1080x1920',
            'social/share-1200x630': '1200x630',
            'social/post-1080x1350/01': '1080x1350',
            'social/post-1080x1350/02': '1080x1350',
            'product-hunt/01': '1270x760',
            'product-hunt/02': '1270x760',
        })
    })

    test('makes iPad and Mac pictures only of screenshots that came from one', () => {
        const paths = Object.keys(sizesOf([TABLET, DESKTOP]))

        expect(paths).toContain('app-store/ipad-13/01')
        expect(paths).toContain('app-store/mac/01')
        expect(paths.some((path) => path.includes('iphone'))).toBe(false)
    })

    test('turns with a phone that lies on its side', () => {
        const lying = { width: PHONE.height, height: PHONE.width }

        expect(sizesOf([lying])).toMatchObject({
            'app-store/iphone-6.9/01': '2868x1320',
            'google-play/phone/01': '1920x1080',
            'social/post-1080x1350/01': '1080x1350',
        })
    })

    test('is named after the app', () => {
        expect(archiveName('Tide & Line!')).toBe('tide-line-launch-kit.zip')
        expect(archiveName('  ')).toBe('app-launch-kit.zip')
    })
})

test('the page shows every board once, after the pictures made of the first one', () => {
    const shots = [PHONE, TABLET, PHONE, DESKTOP]
    const shown = shownSheets('googlePlay', shots)

    expect(shown.map(({ hero }) => hero)).toEqual([true, false, false, false, false])
    expect(
        shownSheets('appStore', shots).map(({ path, place, row }) => [row[place], path]),
    ).toEqual([
        [0, 'app-store/iphone-6.9/01'],
        [1, 'app-store/ipad-13/01'],
        [2, 'app-store/iphone-6.9/02'],
        [3, 'app-store/mac/01'],
    ])
})

describe('a kit', () => {
    test('opens with the name of the app, but not over words that are already there', () => {
        expect(made(KIT).boards.map(({ headline }) => headline)).toEqual(['Tideline', '', ''])

        const written = withHeadline(KIT, 'b', 'Find walks nearby')
        expect(made(written).boards.map(({ headline }) => headline)).toEqual([
            '',
            'Find walks nearby',
            '',
        ])
    })

    test('renames the headline that was the name and no other', () => {
        const kit = renamed(withHeadline(made(KIT), 'b', 'Find walks'), 'Shoreline')

        expect(kit.boards.map(({ headline }) => headline)).toEqual(['Shoreline', 'Find walks', ''])
    })

    test('reorders the boards on screen around the ones a format leaves out', () => {
        const ids = reordered(KIT, ['c', 'a']).boards.map(({ id }) => id)

        expect(ids).toEqual(['c', 'b', 'a'])
        expect(moved(['a', 'b', 'c'], 'c', -1)).toEqual(['a', 'c', 'b'])
        expect(moved(['a', 'b', 'c'], 'c', 1)).toEqual(['a', 'b', 'c'])
    })

    test('stops at eight screenshots', () => {
        const many = Array.from({ length: 10 }, (_, place) => board(`more-${place}`))

        expect(added(KIT, many).boards).toHaveLength(MAX_BOARDS)
    })

    test('puts a scene behind the boards, unless the kit is gone by then', () => {
        const look = { background: { l: 0.3, c: 0.1, h: 200 }, ink: { l: 1, c: 0, h: 0 } }
        const scene = { image, width: 2520, height: 1080, look }

        expect(lookOf(withScene(chosen(KIT, 'calm'), scene))).toBe(look)
        expect(withScene(EMPTY_KIT, scene)).toBe(EMPTY_KIT)
        expect(removed(KIT, 'a').boards.map(({ id }) => id)).toEqual(['b', 'c'])
    })
})

test('a scene runs on whatever image model the connected keys sell', () => {
    expect(sceneOffer(new Set())).toBeUndefined()

    for (const key of new Set(
        IMAGE_MODELS.flatMap((model) => offersOf(model).map(({ via }) => via)),
    )) {
        const offer = sceneOffer(new Set([key]))
        if (offer === undefined) throw new Error(`${key} sells no image model`)

        expect(offer.via).toBe(key)
        expect(sceneSettings(offer.model)).toMatchObject({
            modelId: offer.model.id,
            outputCount: 1,
        })
        expect(offer.model.aspectRatios).toContain(sceneSettings(offer.model).aspectRatio)
    }
})
