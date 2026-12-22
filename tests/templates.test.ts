import { describe, expect, test } from 'vitest'

import { composePrompt } from '../packages/ui/src/features/templates/profile/compose-prompt'
import { pickScenes } from '../packages/ui/src/features/templates/profile/pick-scenes'
import {
    MAX_SET_SIZE,
    PLATFORMS,
    RECIPES,
    type Platform,
} from '../packages/ui/src/features/templates/profile/platforms'
import {
    planned,
    resized,
    shuffled,
    type ProfileSet,
} from '../packages/ui/src/features/templates/profile/profile-set'
import type { SceneCard } from '../packages/ui/src/features/templates/profile/scene-card'
import { DECKS, sceneById } from '../packages/ui/src/features/templates/profile/scenes'

/**
 * Profile photos stand or fall on not looking generated, and most of that is
 * decided before a render: which scenes a set holds and what every prompt says.
 * These pin those decisions down.
 */

const SEEDS = Array.from({ length: 200 }, (_, seed) => seed)

const ALL_SCENES = [...DECKS.linkedin, ...DECKS.instagram]

/** Words that pull a model toward the glossy look the deck exists to avoid. */
const GLOSSY = [
    'cinematic',
    'bokeh',
    '85mm',
    '50mm',
    'professional',
    '8k',
    '4k',
    'masterpiece',
    'stunning',
    'beautiful',
    'gorgeous',
    'golden hour',
    'depth of field',
    'shallow focus',
    'studio',
    'portrait mode',
    'dslr',
    'hdr',
    'flawless',
    'perfect',
    'background blur',
    'blurred background',
]

function count(cards: readonly SceneCard[], matches: (card: SceneCard) => boolean): number {
    return cards.filter((card) => matches(card)).length
}

function looksAway(card: SceneCard): boolean {
    return card.gaze !== 'camera'
}

function mostRepeated(cards: readonly SceneCard[], key: (card: SceneCard) => string): number {
    const tally = new Map<string, number>()

    for (const card of cards) {
        tally.set(key(card), (tally.get(key(card)) ?? 0) + 1)
    }

    return Math.max(...tally.values())
}

describe('the scene decks', () => {
    test('ids are unique, since recent sets are remembered by them', () => {
        expect(new Set(ALL_SCENES.map((card) => card.id)).size).toBe(ALL_SCENES.length)
    })

    test('no prompt asks for the glossy look', () => {
        for (const card of ALL_SCENES) {
            const prompt = card.prompt.toLowerCase()

            for (const word of GLOSSY) {
                expect(prompt, `${card.id} says "${word}"`).not.toContain(word)
            }
        }
    })

    test('a dating profile opens with a clear face and never shows a back', () => {
        const faces = DECKS.tinder.filter((card) => card.slot === 'face')

        expect(faces.length).toBeGreaterThanOrEqual(10)
        expect(faces.every((card) => card.gaze === 'camera' && card.shotBy === 'friend')).toBe(true)
        expect(DECKS.tinder.some((card) => card.gaze === 'hidden')).toBe(false)
    })
})

describe('picking a set', () => {
    test('a set is the size asked for, with no card twice and none from another platform', () => {
        for (const platform of PLATFORMS) {
            for (const seed of SEEDS) {
                const set = pickScenes({ platform, count: MAX_SET_SIZE, seed })

                expect(set).toHaveLength(MAX_SET_SIZE)
                expect(new Set(set.map((card) => card.id)).size).toBe(MAX_SET_SIZE)
                expect(set.every((card) => DECKS[platform].includes(card))).toBe(true)
            }
        }
    })

    test('the same seed plans the same set', () => {
        expect(pickScenes({ platform: 'tinder', count: 6, seed: 42 })).toEqual(
            pickScenes({ platform: 'tinder', count: 6, seed: 42 }),
        )
    })

    test('a Tinder set follows its recipe: face first, then the rest of the profile', () => {
        for (const seed of SEEDS) {
            const set = pickScenes({ platform: 'tinder', count: 6, seed })

            expect(set.map((card) => card.slot)).toEqual(RECIPES.tinder.opening)
        }
    })
})

describe('spreading a set', () => {
    test('limits hold even in the largest sets', () => {
        for (const seed of SEEDS) {
            const tinder = pickScenes({ platform: 'tinder', count: MAX_SET_SIZE, seed })
            const instagram = pickScenes({ platform: 'instagram', count: MAX_SET_SIZE, seed })

            expect(count(tinder, (card) => card.slot === 'social')).toBeLessThanOrEqual(2)
            expect(count(instagram, (card) => card.slot === 'face')).toBeLessThanOrEqual(2)

            for (const set of [tinder, instagram]) {
                expect(
                    count(set, (card) => card.shotBy === 'selfie' || card.shotBy === 'mirror'),
                ).toBeLessThanOrEqual(1)
                expect(count(set, (card) => card.gaze === 'hidden')).toBeLessThanOrEqual(1)
            }
        }
    })

    test('no set repeats a place, an outfit or a pose, not even the largest', () => {
        for (const platform of PLATFORMS) {
            for (const size of [RECIPES[platform].defaultCount, MAX_SET_SIZE]) {
                for (const seed of SEEDS) {
                    const set = pickScenes({ platform, count: size, seed })

                    expect(mostRepeated(set, (card) => card.place)).toBe(1)
                    expect(mostRepeated(set, (card) => card.outfit)).toBe(1)
                    expect(mostRepeated(set, (card) => card.pose)).toBe(1)
                }
            }
        }
    })

    test('the next set holds none of the last one', () => {
        for (const platform of PLATFORMS) {
            const size = RECIPES[platform].defaultCount
            const recent = pickScenes({ platform, count: size, seed: 1 }).map((card) => card.id)
            const next = pickScenes({ platform, count: size, seed: 2, recent })

            expect(next.some((card) => recent.includes(card.id))).toBe(false)
        }
    })
})

describe('where they look', () => {
    test('some photos look away, and a LinkedIn set at most one', () => {
        for (const seed of SEEDS) {
            const linkedin = pickScenes({ platform: 'linkedin', count: 4, seed })
            const instagram = pickScenes({ platform: 'instagram', count: 8, seed })

            expect(count(linkedin, looksAway)).toBeLessThanOrEqual(1)
            expect(count(instagram, looksAway)).toBeGreaterThanOrEqual(2)
            expect(count(instagram, looksAway)).toBeLessThanOrEqual(5)
        }
    })
})

describe('changing a planned set', () => {
    const set = planned('instagram', 4, [])
    const [first, second, third, fourth] = set.shots

    if (
        first === undefined ||
        second === undefined ||
        third === undefined ||
        fourth === undefined
    ) {
        throw new Error('the fixture needs four shots')
    }

    const touched: ProfileSet = {
        ...set,
        shots: [
            { ...first, scene: 'Edited by hand.' },
            { ...second, status: 'rendering' },
            third,
            fourth,
        ],
    }

    test('shuffle replaces only untouched cards', () => {
        const next = shuffled(touched, [])

        expect(next.shots[0]).toEqual(touched.shots[0])
        expect(next.shots[1]).toEqual(touched.shots[1])
        expect(next.shots.slice(2).map((shot) => shot.card.id)).not.toEqual(
            touched.shots.slice(2).map((shot) => shot.card.id),
        )
    })

    test('shrinking drops untouched cards from the end and keeps edits and renders', () => {
        const next = resized(touched, 1, [])

        expect(next.shots.map((shot) => shot.id)).toEqual([first.id, second.id])
    })
})

/** The full prompt of a scene as it was written. */
function promptFor(id: string, platform: Platform): string {
    const scene = sceneById(id)

    if (scene === undefined) {
        throw new Error(`${id} is gone`)
    }

    return composePrompt({ card: { ...scene, ratio: '1:1' }, scene: scene.prompt }, platform, 2)
}

describe('prompts', () => {
    const [scene] = DECKS.instagram

    if (scene === undefined) {
        throw new Error('the deck is empty')
    }

    const card = { ...scene, ratio: '3:4' as const }

    test('the scene as edited leads, then who it is and which camera it was', () => {
        const parts = composePrompt(
            { card, scene: '  Sitting on a bench.  ' },
            'instagram',
            3,
        ).split('\n\n')

        expect(parts).toHaveLength(4)
        expect(parts[0]).toBe('Sitting on a bench.')
        expect(parts[1]).toContain('the real adult in images 1 to 3,')
        expect(parts[2]).toContain('ordinary phone')
    })

    test('one photo is described as one', () => {
        expect(composePrompt({ card, scene: 'A scene.' }, 'instagram', 1)).toContain(
            'the real adult in image 1,',
        )
    })

    test('the camera is the one the scene was taken with', () => {
        expect(promptFor('about-to-leave', 'tinder')).toContain('on a timer')
        expect(promptFor('arms-length', 'tinder')).toContain('front camera')
        expect(promptFor('office-window', 'linkedin')).toContain('decent camera')
    })
})
