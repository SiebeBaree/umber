/**
 * What a screenshot was taken on, worked out from its pixels, and the frame
 * Umber draws around it. A frame always takes the screenshot's own shape, so
 * nothing is ever stretched or cropped to fit one.
 */
export interface Size {
    readonly width: number
    readonly height: number
}

export type Device = 'phone' | 'duo' | 'tablet' | 'desktop'

type ScreenSize = readonly [short: number, long: number]

/** iPhones with a Dynamic Island, which a screenshot leaves out. */
const ISLAND_SIZES: readonly ScreenSize[] = [
    [1179, 2556],
    [1206, 2622],
    [1260, 2736],
    [1290, 2796],
    [1320, 2868],
]

/**
 * What a screenshot of these exact sizes was taken on, whichever way it was held:
 * Apple's own sizes, and those of the phones most used with Android.
 */
const KNOWN_SIZES: Readonly<Record<Exclude<Device, 'desktop'>, readonly ScreenSize[]>> = {
    phone: [
        ...ISLAND_SIZES,
        [750, 1334],
        [828, 1792],
        [1080, 2340],
        [1125, 2436],
        [1170, 2532],
        [1242, 2208],
        [1242, 2688],
        [1284, 2778],
        // Android
        [1080, 2400],
        [1080, 2408],
        [1080, 2412],
        [1080, 2424],
        [1280, 2856],
        [1344, 2992],
        [1440, 3088],
        [1440, 3120],
        [1440, 3200],
    ],
    // Outside and inside. An iPad has nearly the same shape.
    duo: [
        [1398, 2034],
        [2007, 2853],
    ],
    tablet: [
        [1488, 2266],
        [1512, 2316],
        [1536, 2048],
        [1620, 2160],
        [1640, 2360],
        [1668, 2224],
        [1668, 2388],
        [1668, 2420],
        [2048, 2732],
        [2064, 2752],
    ],
}

function isOneOf({ height, width }: Size, sizes: readonly ScreenSize[]): boolean {
    return sizes.some(
        ([short, long]) => Math.min(width, height) === short && Math.max(width, height) === long,
    )
}

export function isLandscape({ height, width }: Size): boolean {
    return width > height
}

/**
 * By its exact size where that is known. Any other wide picture is a window,
 * which can have every shape, and any other upright one goes by its shape.
 */
export function deviceOf(shot: Size): Device {
    for (const device of ['phone', 'duo', 'tablet'] as const) {
        if (isOneOf(shot, KNOWN_SIZES[device])) {
            return device
        }
    }

    if (isLandscape(shot)) {
        return 'desktop'
    }

    return shot.height / shot.width >= 1.55 ? 'phone' : 'tablet'
}

/** Everything as a share of the short side of the screen. */
interface Frame {
    /** From the edge of the screen to the outside of the device. */
    readonly bezel: number
    /** How round the screen's corners are. The body follows from it. */
    readonly corner: number
}

const FRAMES: Readonly<Record<Device, Frame>> = {
    phone: { bezel: 0.034, corner: 0.14 },
    duo: { bezel: 0.03, corner: 0.08 },
    tablet: { bezel: 0.034, corner: 0.032 },
    desktop: { bezel: 0, corner: 0.03 },
}

/** Phones from before the rounded screen: 16:9, with content right into the corners. */
const SQUARE_PHONE: Frame = { bezel: 0.04, corner: 0.05 }

export function frameOf(shot: Size): Frame {
    const device = deviceOf(shot)
    const stretch = Math.max(shot.width, shot.height) / Math.min(shot.width, shot.height)

    return device === 'phone' && stretch < 1.9 ? SQUARE_PHONE : FRAMES[device]
}

export function hasIsland(shot: Size): boolean {
    return !isLandscape(shot) && isOneOf(shot, ISLAND_SIZES)
}

/** Height over width of the whole device, frame included. */
export function outerRatio(shot: Size): number {
    const around = 2 * frameOf(shot).bezel * Math.min(shot.width, shot.height)

    return (shot.height + around) / (shot.width + around)
}
