import { describe, expect, test } from 'vitest'

import { cropFor } from '../packages/ui/src/features/launch-kit/backdrop'
import { contrast } from '../packages/ui/src/features/launch-kit/colour'
import { deviceOf, outerRatio, type Size } from '../packages/ui/src/features/launch-kit/devices'
import type { MeasureText } from '../packages/ui/src/features/launch-kit/fit-text'
import { FORMATS } from '../packages/ui/src/features/launch-kit/formats'
import { DIRECTIONS, layoutBoard } from '../packages/ui/src/features/launch-kit/layout'
import { paletteOf, TONES } from '../packages/ui/src/features/launch-kit/palette'

/**
 * A board leaves Umber without anybody checking its pixels, so whatever is on
 * it has to be on it for any screenshot, any headline and any size.
 */

/** Every letter as wide, which is enough to break and shrink by. */
const measure: MeasureText = (text, size, style) => text.length * size * (0.55 + style.tracking)

const SIZES: readonly Size[] = Object.values(FORMATS).flatMap(({ targets }) =>
    targets.flatMap(({ size }) => [size, { width: size.height, height: size.width }]),
)

const SHOTS: readonly Size[] = [
    { width: 1320, height: 2868 },
    { width: 1080, height: 1920 },
    { width: 2868, height: 1320 },
    { width: 1398, height: 2034 },
    { width: 2064, height: 2752 },
    { width: 2752, height: 2064 },
    { width: 2880, height: 1800 },
    { width: 900, height: 900 },
]

const HEADLINES = [
    'Tideline',
    'Know when the sea lets you cross',
    'One\nline\nafter\nanother',
    'Donaudampfschifffahrtsgesellschaft',
    '海が渡れるときを知るためのアプリです',
    'Everything you need to plan a walk along the coast, from the first tide of the day to the last',
]

const BOARDS = DIRECTIONS.flatMap((direction) =>
    SIZES.flatMap((size) =>
        SHOTS.flatMap((shot) =>
            HEADLINES.map((headline) => ({
                name: `${direction} ${size.width}x${size.height}, ${shot.width}x${shot.height}, ${headline}`,
                size,
                shot,
                layout: layoutBoard(direction, {
                    boards: [
                        { ...shot, headline },
                        { ...shot, headline },
                    ],
                    index: 1,
                    size,
                    measure,
                }),
            })),
        ),
    ),
)

describe('a launch kit board', () => {
    test('keeps every line of the headline on the board and inside its box', () => {
        for (const { layout, name, size } of BOARDS) {
            const { headline } = layout
            if (headline === null) throw new Error(`${name} lost its headline`)

            expect(headline.x, name).toBeGreaterThanOrEqual(0)
            expect(headline.y, name).toBeGreaterThanOrEqual(0)
            expect(headline.x + headline.width, name).toBeLessThanOrEqual(size.width)
            expect(headline.y + headline.height, name).toBeLessThanOrEqual(size.height)

            for (const line of headline.lines) {
                expect(measure(line, headline.size, headline.style), name).toBeLessThanOrEqual(
                    headline.width,
                )
            }
        }
    })

    test('never stretches a screenshot, and always shows it', () => {
        for (const { layout, name, shot, size } of BOARDS) {
            const own = layout.devices.filter((device) => device.board === 1)
            expect(own, name).toHaveLength(1)

            for (const { height, width } of layout.devices) {
                expect(height / width, name).toBeCloseTo(outerRatio(shot))
            }
            for (const { height, width, x, y } of own) {
                expect(x + width / 2, name).toBeGreaterThan(0)
                expect(x + width / 2, name).toBeLessThan(size.width)
                expect(y + height, name).toBeGreaterThan(0)
                expect(y, name).toBeLessThan(size.height)
            }
        }
    })

    test('has no headline when none was written', () => {
        const size = { width: 1320, height: 2868 }
        const boards = [{ ...size, headline: '' }]

        for (const direction of DIRECTIONS) {
            expect(layoutBoard(direction, { boards, index: 0, size, measure }).headline).toBeNull()
        }
    })
})

describe('a device that hangs over the edge', () => {
    test('goes on exactly where the board before it stopped', () => {
        const phone = { width: 1320, height: 2868, headline: 'Tideline' }
        const boards = [phone, { width: 1080, height: 1920, headline: '' }, phone]

        for (const size of SIZES.filter(({ height, width }) => height > width)) {
            const layouts = boards.map((_, index) =>
                layoutBoard('bold', { boards, index, size, measure }),
            )

            for (const index of [1, 2]) {
                const own = layouts[index - 1]?.devices.at(-1)
                const [before] = layouts[index]?.devices ?? []
                if (own === undefined) throw new Error('A board lost its device')

                expect(before).toEqual({ ...own, x: expect.closeTo(own.x - size.width) })
            }
        }
    })

    test('does not run on into a board of another shape', () => {
        const upright = { width: 1320, height: 2868, headline: 'Tideline' }
        const lying = { width: 2868, height: 1320, headline: 'Tideline' }

        for (const [boards, size] of [
            [[upright, lying], { width: 2868, height: 1320 }],
            [[lying, upright], { width: 1320, height: 2868 }],
            // A wide board stands an upright phone beside its text.
            [[upright, lying], { width: 1270, height: 760 }],
        ] as const) {
            const { devices } = layoutBoard('bold', { boards, index: 1, size, measure })

            expect(devices.map(({ board }) => board)).toEqual([1])
        }
    })

    test('stands only with upright ones on a wide board', () => {
        const upright = { width: 1320, height: 2868, headline: 'Tideline' }
        const lying = { width: 2868, height: 1320, headline: '' }
        const boards = [upright, lying, upright, upright, upright]
        const size = { width: 1200, height: 630 }
        const { devices } = layoutBoard('bold', { boards, index: 0, size, measure })

        expect(devices.map(({ board }) => board)).toEqual([0, 2, 3])
    })
})

test('a screenshot gets the frame of what it was taken on', () => {
    expect(SHOTS.map((shot) => deviceOf(shot))).toEqual([
        'phone',
        'phone',
        'phone',
        'duo',
        'tablet',
        'tablet',
        'desktop',
        'tablet',
    ])
})

test('a device leaves the headline of the next board free, also from a board without one', () => {
    const bare = { width: 1320, height: 2868, headline: '' }
    const boards = [bare, { ...bare, headline: 'Plan the whole month in one view' }]

    for (const size of SIZES.filter(({ height, width }) => height > width)) {
        const { devices, headline } = layoutBoard('bold', { boards, index: 1, size, measure })
        if (headline === null) throw new Error('The headline is gone')

        for (const { angle, height, width, y } of devices) {
            // The highest corner of a leaning device.
            const reach = (height * Math.cos(angle) + width * Math.sin(angle)) / 2
            expect(y + height / 2 - reach).toBeGreaterThanOrEqual(headline.y + headline.height)
        }
    }
})

test('a wide picture is a window, unless a phone or tablet is known to make one that size', () => {
    const wide = [
        [1440, 1000],
        [1200, 900],
        [1800, 850],
        [3440, 1440],
        [1920, 1080],
        // iPhone SE, two Pixels, iPad mini, iPad.
        [1334, 750],
        [2400, 1080],
        [2992, 1344],
        [2266, 1488],
        [2160, 1620],
    ] as const

    expect(wide.map(([width, height]) => deviceOf({ width, height }))).toEqual([
        'desktop',
        'desktop',
        'desktop',
        'desktop',
        'desktop',
        'phone',
        'phone',
        'phone',
        'tablet',
        'tablet',
    ])
})

test('one scene runs on from board to board without leaving the picture', () => {
    const picture = { width: 2520, height: 1080 }
    const size = { width: 1320, height: 2868 }
    const crops = [0, 1, 2].map((index) => cropFor(picture, { count: 3, index, size }))

    for (const [place, crop] of crops.entries()) {
        const before = crops[place - 1]

        expect(crop.x).toBeGreaterThanOrEqual(0)
        expect(crop.x + crop.width).toBeLessThanOrEqual(picture.width)
        expect(crop.y + crop.height).toBeLessThanOrEqual(picture.height)
        expect(crop.width / crop.height).toBeCloseTo(size.width / size.height)
        if (before !== undefined) expect(crop.x).toBeCloseTo(before.x + before.width)
    }
})

test('white or dark type reads on every background, whatever colour the app is', () => {
    const channels = [0, 64, 128, 192, 255]

    for (const red of channels) {
        for (const green of channels) {
            for (const blue of channels) {
                const palette = paletteOf([[red, green, blue, 255]])

                for (const tone of TONES) {
                    const { background, ink } = palette[tone]
                    // What WCAG asks of large type.
                    expect(
                        contrast(background, ink),
                        `${tone} of ${red} ${green} ${blue}`,
                    ).toBeGreaterThan(3)
                }
            }
        }
    }
})
