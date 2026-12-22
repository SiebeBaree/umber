/**
 * Colours in OKLCH, where equal steps look equal. A whole palette can be drawn
 * from one hue there, which RGB cannot do.
 */
export interface Colour {
    /** Lightness, 0 to 1. */
    readonly l: number
    /** Chroma: 0 is grey, 0.2 is vivid. */
    readonly c: number
    /** Hue in degrees. */
    readonly h: number
}

export type Rgb = readonly [red: number, green: number, blue: number]

const DEGREES = 180 / Math.PI

/** From a channel as stored (0 to 255) to light. */
function toLinear(channel: number): number {
    const value = channel / 255

    return value <= 0.040_45 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

/** The other way, to 0 to 1. */
function fromLinear(value: number): number {
    return value <= 0.003_130_8 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055
}

export function fromRgb([red, green, blue]: Rgb): Colour {
    const r = toLinear(red)
    const g = toLinear(green)
    const b = toLinear(blue)

    const long = Math.cbrt(0.412_221_470_8 * r + 0.536_332_536_3 * g + 0.051_445_994_5 * b)
    const medium = Math.cbrt(0.211_903_498_2 * r + 0.680_699_545_1 * g + 0.107_396_956_6 * b)
    const short = Math.cbrt(0.088_302_461_9 * r + 0.281_718_837_6 * g + 0.629_978_700_5 * b)

    const a = 1.977_998_495_1 * long - 2.428_592_205 * medium + 0.450_593_709_9 * short
    const bee = 0.025_904_037_1 * long + 0.782_771_766_2 * medium - 0.808_675_766 * short

    return {
        l: 0.210_454_255_3 * long + 0.793_617_785 * medium - 0.004_072_046_8 * short,
        c: Math.hypot(a, bee),
        h: (Math.atan2(bee, a) * DEGREES + 360) % 360,
    }
}

/** Linear channels, which fall outside 0 to 1 when a screen cannot show the colour. */
function toLinearRgb({ c, h, l }: Colour): Rgb {
    const a = c * Math.cos(h / DEGREES)
    const b = c * Math.sin(h / DEGREES)

    const long = (l + 0.396_337_777_4 * a + 0.215_803_757_3 * b) ** 3
    const medium = (l - 0.105_561_345_8 * a - 0.063_854_172_8 * b) ** 3
    const short = (l - 0.089_484_177_5 * a - 1.291_485_548 * b) ** 3

    return [
        4.076_741_662_1 * long - 3.307_711_591_3 * medium + 0.230_969_929_2 * short,
        -1.268_438_004_6 * long + 2.609_757_401_1 * medium - 0.341_319_396_5 * short,
        -0.004_196_086_3 * long - 0.703_418_614_7 * medium + 1.707_614_701 * short,
    ]
}

function showable(channels: Rgb): boolean {
    return channels.every((channel) => channel > -0.0001 && channel < 1.0001)
}

/**
 * The nearest colour a screen can show. It gives up chroma and keeps lightness
 * and hue, so a palette never shifts towards another colour.
 */
export function toRgb({ c, h, l }: Colour): Rgb {
    let chroma = c

    while (chroma > 0 && !showable(toLinearRgb({ l, c: chroma, h }))) {
        chroma = Math.max(0, chroma - 0.002)
    }

    const [red, green, blue] = toLinearRgb({ l, c: chroma, h }).map((channel) =>
        Math.round(fromLinear(Math.min(1, Math.max(0, channel))) * 255),
    )

    return [red ?? 0, green ?? 0, blue ?? 0]
}

export function toHex(colour: Colour): string {
    return `#${toRgb(colour)
        .map((channel) => channel.toString(16).padStart(2, '0'))
        .join('')}`
}

function luminance(colour: Colour): number {
    const [red, green, blue] = toRgb(colour)

    return 0.2126 * toLinear(red) + 0.7152 * toLinear(green) + 0.0722 * toLinear(blue)
}

/** The WCAG contrast ratio, 1 to 21. Large type needs 3. */
export function contrast(one: Colour, other: Colour): number {
    const light = Math.max(luminance(one), luminance(other))
    const dark = Math.min(luminance(one), luminance(other))

    return (light + 0.05) / (dark + 0.05)
}
