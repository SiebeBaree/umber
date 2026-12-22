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

/** iPhone Duo, outside and inside. An iPad has nearly the same shape, so only the exact size tells. */
const DUO_SIZES: readonly (readonly [short: number, long: number])[] = [
    [1398, 2034],
    [2007, 2853],
]

/** iPhones with a Dynamic Island, which a screenshot leaves out. */
const ISLAND_SIZES: readonly (readonly [short: number, long: number])[] = [
    [1179, 2556],
    [1206, 2622],
    [1260, 2736],
    [1290, 2796],
    [1320, 2868],
]

function isOneOf(
    { height, width }: Size,
    sizes: readonly (readonly [short: number, long: number])[],
): boolean {
    return sizes.some(
        ([short, long]) => Math.min(width, height) === short && Math.max(width, height) === long,
    )
}

export function isLandscape({ height, width }: Size): boolean {
    return width > height
}

export function deviceOf(shot: Size): Device {
    if (isOneOf(shot, DUO_SIZES)) {
        return 'duo'
    }

    const stretch = Math.max(shot.width, shot.height) / Math.min(shot.width, shot.height)

    if (isLandscape(shot) && stretch >= 1.5 && stretch < 1.95) {
        return 'desktop'
    }

    return stretch >= 1.55 ? 'phone' : 'tablet'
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
