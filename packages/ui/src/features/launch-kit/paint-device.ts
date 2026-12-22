import { frameOf, hasIsland, type Size } from './devices'
import type { PlacedDevice } from './layout-parts'

/** Drawing one device: its shadow, its body and the screenshot inside. */

export type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

export interface Shot extends Size {
    readonly image: CanvasImageSource
}

type Box = Pick<PlacedDevice, 'height' | 'width' | 'x' | 'y'>

const GLASS = '#050506'

/** Across the body: bright at both edges, where the sides turn away. */
const METAL = [
    [0, '#8d9096'],
    [0.012, '#3b3d42'],
    [0.5, '#5d6066'],
    [0.988, '#3b3d42'],
    [1, '#8d9096'],
] as const

/** One shadow close to the device and one far below it, in shares of its short side. */
const SHADOWS = [
    { blur: 0.05, drop: 0.015, strength: 0.22 },
    { blur: 0.24, drop: 0.09, strength: 0.3 },
] as const

function roundRect(context: Context, box: Box, radius: number) {
    context.beginPath()
    context.roundRect(box.x, box.y, box.width, box.height, radius)
}

function inset(box: Box, by: number): Box {
    return {
        x: box.x + by,
        y: box.y + by,
        width: box.width - 2 * by,
        height: box.height - 2 * by,
    }
}

function drawShadow(
    context: Context,
    device: PlacedDevice,
    radius: number,
    { scale, shadow }: Pick<DevicePaint, 'scale' | 'shadow'>,
) {
    const short = Math.min(device.width, device.height)

    for (const { blur, drop, strength } of SHADOWS) {
        context.save()
        context.shadowColor = `rgb(${shadow} / ${strength})`
        // Canvas counts these in pixels of the canvas, whatever it is scaled to.
        context.shadowBlur = short * blur * scale
        context.shadowOffsetY = short * drop * scale
        context.fillStyle = GLASS
        roundRect(context, inset(device, short * 0.01), radius)
        context.fill()
        context.restore()
    }
}

/** The metal edge: a light line where the side of the body catches the light. */
function drawBody(context: Context, device: PlacedDevice, radius: number, bezel: number) {
    const metal = context.createLinearGradient(device.x, 0, device.x + device.width, 0)

    for (const [at, colour] of METAL) {
        metal.addColorStop(at, colour)
    }

    context.fillStyle = metal
    roundRect(context, device, radius)
    context.fill()

    const edge = bezel * 0.24
    context.fillStyle = GLASS
    roundRect(context, inset(device, edge), radius - edge)
    context.fill()
}

/** The hole for the camera in an iPhone, in the place the screenshot kept free for it. */
function drawIsland(context: Context, screen: Box, short: number) {
    const width = short * 0.285
    const height = short * 0.084

    context.fillStyle = GLASS
    roundRect(
        context,
        { x: screen.x + (screen.width - width) / 2, y: screen.y + short * 0.032, width, height },
        height / 2,
    )
    context.fill()
}

export interface DevicePaint {
    readonly shot: Shot
    /** Pixels of the canvas per pixel of the board. */
    readonly scale: number
    /** The colour of its shadow, as `r g b`. */
    readonly shadow: string
}

export function paintDevice(
    context: Context,
    device: PlacedDevice,
    { scale, shadow, shot }: DevicePaint,
) {
    const frame = frameOf(shot)
    // A frame is given in shares of the screen's short side, which is the body without its bezels.
    const short = Math.min(device.width, device.height) / (1 + 2 * frame.bezel)
    const bezel = frame.bezel * short
    const corner = frame.corner * short
    const screen = inset(device, bezel)
    const centre = { x: device.x + device.width / 2, y: device.y + device.height / 2 }

    context.save()
    context.translate(centre.x, centre.y)
    context.rotate(device.angle)
    context.translate(-centre.x, -centre.y)

    drawShadow(context, device, corner + bezel, { shadow, scale })

    if (bezel > 0) {
        drawBody(context, device, corner + bezel, bezel)
    }

    context.save()
    roundRect(context, screen, corner)
    context.clip()
    context.drawImage(shot.image, screen.x, screen.y, screen.width, screen.height)
    context.restore()

    if (bezel === 0) {
        // A window has no body, only the thin line a desktop draws around one.
        context.strokeStyle = 'rgb(128 128 128 / 0.4)'
        context.lineWidth = short * 0.0016
        roundRect(context, screen, corner)
        context.stroke()
    }

    if (hasIsland(shot)) {
        drawIsland(context, screen, short)
    }

    context.restore()
}
