import { contrast, fromRgb, type Colour } from './colour'

/**
 * The colours of a kit, read off the screenshots. Every background is drawn
 * from the app's own main colour, so a set always looks like it belongs to it.
 */

/** The backgrounds on offer, lightest first. */
export const TONES = ['mist', 'soft', 'brand', 'accent', 'deep', 'night'] as const

export type Tone = (typeof TONES)[number]

/** A background and the colour that reads on it. */
export interface Look {
    readonly background: Colour
    readonly ink: Colour
}

export type Palette = Readonly<Record<Tone, Look>>

/** One screenshot as plain RGBA bytes, scaled down first. */
export type Pixels = ArrayLike<number>

const HUE_STEP = 15
const HUE_BINS = 360 / HUE_STEP

/** Greys, near blacks and near whites say nothing about a colour. */
const MIN_CHROMA = 0.045

/** For an app without any colour of its own. */
const FALLBACK: Colour = { l: 0.55, c: 0.19, h: 262 }

interface Bin {
    weight: number
    /** Sums of the colours in it, by weight. */
    l: number
    c: number
    /** The hue as a vector, so that 359 and 1 average to 0. */
    x: number
    y: number
}

function emptyBins(): Bin[] {
    return Array.from({ length: HUE_BINS }, () => ({ weight: 0, l: 0, c: 0, x: 0, y: 0 }))
}

/** Adds one screenshot. Each counts for the same total, so a colour that comes back wins. */
function addShot(bins: readonly Bin[], pixels: Pixels): void {
    const shot = emptyBins()
    let total = 0

    for (let at = 0; at + 3 < pixels.length; at += 4) {
        const colour = fromRgb([pixels[at] ?? 0, pixels[at + 1] ?? 0, pixels[at + 2] ?? 0])
        const bin = shot[Math.floor(colour.h / HUE_STEP) % HUE_BINS]

        if (bin !== undefined && colour.c > MIN_CHROMA && colour.l > 0.2 && colour.l < 0.95) {
            // Vivid pixels are buttons and brand colours. Pale ones are panels and photos.
            const weight = colour.c ** 3
            const angle = (colour.h * Math.PI) / 180

            total += weight
            bin.weight += weight
            bin.l += weight * colour.l
            bin.c += weight * colour.c
            bin.x += weight * Math.cos(angle)
            bin.y += weight * Math.sin(angle)
        }
    }

    for (const [index, bin] of bins.entries()) {
        const added = shot[index]

        if (added !== undefined && total > 0) {
            bin.weight += added.weight / total
            bin.l += added.l / total
            bin.c += added.c / total
            bin.x += added.x / total
            bin.y += added.y / total
        }
    }
}

function average(bin: Bin): Colour {
    return {
        l: bin.l / bin.weight,
        c: bin.c / bin.weight,
        h: ((Math.atan2(bin.y, bin.x) * 180) / Math.PI + 360) % 360,
    }
}

function hueApart(one: Colour, other: Colour): number {
    const apart = Math.abs(one.h - other.h) % 360

    return Math.min(apart, 360 - apart)
}

/** The app's main colour, and the strongest one that is clearly another colour. */
function mainColours(shots: readonly Pixels[]): readonly [Colour, Colour] {
    const bins = emptyBins()

    for (const pixels of shots) {
        addShot(bins, pixels)
    }

    const colours = bins
        .filter((bin) => bin.weight > 0.02)
        .toSorted((a, b) => b.weight - a.weight)
        .map((bin) => average(bin))
    const main = colours[0] ?? FALLBACK
    const second = colours.find((colour) => hueApart(colour, main) > 50)

    return [main, second ?? { ...main, h: (main.h + 45) % 360 }]
}

const WHITE: Colour = { l: 1, c: 0, h: 0 }

/** From this lightness on, a colour carries dark type instead of white. */
const BRIGHT = 0.7

/** White where white reads at headline size, otherwise a dark shade of the same hue. */
export function withInk(background: Colour): Look {
    const dark: Colour = { l: 0.26, c: Math.min(background.c * 2, 0.06), h: background.h }

    return { background, ink: background.l < BRIGHT ? WHITE : dark }
}

/** Orange to lime. Dark versions of these are brown, so they stay bright. */
function isWarm({ h }: Colour): boolean {
    return h > 48 && h < 130
}

/**
 * The app's colour, made to fill a page with. Warm ones stay bright under dark
 * type. Any other goes as dark as white type needs.
 */
function asBackground(colour: Colour): Colour {
    const { h } = colour
    const c = Math.max(0.1, colour.c)

    if (isWarm(colour)) {
        return { l: Math.min(0.86, Math.max(0.76, colour.l)), c, h }
    }

    let l = Math.min(BRIGHT - 0.01, Math.max(0.46, colour.l))

    while (contrast(WHITE, { l, c, h }) < 3.6) {
        l -= 0.01
    }

    return { l, c, h }
}

export function paletteOf(shots: readonly Pixels[]): Palette {
    const [main, second] = mainColours(shots)
    const { h } = main

    return {
        mist: withInk({ l: 0.955, c: 0.018, h }),
        soft: withInk({ l: 0.87, c: 0.07, h }),
        brand: withInk(asBackground(main)),
        accent: withInk(asBackground(second)),
        deep: withInk({ l: 0.32, c: 0.08, h }),
        night: withInk({ l: 0.16, c: 0.018, h }),
    }
}

/** What reads on a picture: its average colour stands in for a background. */
export function sceneLook(pixels: Pixels): Look {
    const sums = [0, 0, 0]
    let count = 0

    for (let at = 0; at + 3 < pixels.length; at += 4) {
        for (const channel of [0, 1, 2]) {
            sums[channel] = (sums[channel] ?? 0) + (pixels[at + channel] ?? 0)
        }

        count += 1
    }

    const [red = 0, green = 0, blue = 0] = sums

    return withInk(fromRgb([red / count, green / count, blue / count]))
}
