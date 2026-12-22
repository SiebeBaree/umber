import { cropFor } from './backdrop'
import { toHex, toRgb, type Colour } from './colour'
import type { MeasureText, TextStyle } from './fit-text'
import type { BoardLayout, PlacedDevice, PlacedText } from './layout-parts'
import { paintDevice, type Context, type DevicePaint, type Shot } from './paint-device'
import type { Look } from './palette'

/** Draws a laid out board. The preview calls this at a small scale and the export at 1. */

export interface PaintInput {
    readonly layout: BoardLayout
    /** Every screenshot of the row, by board. */
    readonly shots: readonly Shot[]
    readonly index: number
    readonly look: Look
    /** A picture behind the row. Without one the background is the colour alone. */
    readonly scene: Shot | null
    /** Pixels of the canvas per pixel of the board. */
    readonly scale: number
    readonly fontFamily: string
    /** Leaves the headline out while the field to edit it stands in its place. */
    readonly withoutHeadline?: boolean
}

function setFont(context: Context, size: number, style: TextStyle, family: string) {
    context.font = `${style.weight} ${size}px ${family}`
    context.letterSpacing = `${style.tracking * size}px`
}

/** Measures with the very font the boards are drawn in. */
export function createMeasure(fontFamily: string): MeasureText {
    const context = new OffscreenCanvas(1, 1).getContext('2d')

    return (text, size, style) => {
        if (context === null) {
            return 0
        }

        setFont(context, size, style, fontFamily)

        return context.measureText(text).width
    }
}

function drawHeadline(context: Context, text: PlacedText, colour: string, family: string) {
    setFont(context, text.size, text.style, family)
    context.fillStyle = colour

    const step = text.size * text.style.leading
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = context.measureText('H')
    // Where a browser puts the baseline in a line this high, so the edit field lands on top.
    const baseline = (step - up - down) / 2 + up

    for (const [row, line] of text.lines.entries()) {
        const spare = text.align === 'left' ? 0 : text.width - context.measureText(line).width

        context.fillText(line, text.x + spare / 2, text.y + row * step + baseline)
    }
}

/** A soft cloud of the background colour behind the headline, so it reads on any picture. */
function drawCloud(context: Context, text: PlacedText, colour: Colour, scale: number) {
    const away = 10_000

    context.save()
    context.shadowColor = `rgb(${toRgb(colour).join(' ')} / 0.75)`
    context.shadowBlur = text.size * 2.6 * scale
    // The box itself is drawn off the board. Only its shadow lands on it.
    context.shadowOffsetX = away * scale
    context.fillRect(text.x - away, text.y, text.width, text.height)
    context.restore()
}

/** Drawn on a sheet of its own, because only the device may fade and not what is behind it. */
function drawFaded(
    context: Context,
    device: PlacedDevice,
    fade: NonNullable<PlacedDevice['fade']>,
    paint: DevicePaint,
) {
    const { height, width } = context.canvas
    const sheet = new OffscreenCanvas(width, height)
    const layer = sheet.getContext('2d')

    if (layer === null) {
        return
    }

    layer.scale(paint.scale, paint.scale)
    layer.imageSmoothingQuality = 'high'
    paintDevice(layer, device, paint)

    const mask = layer.createLinearGradient(0, fade.from, 0, fade.to)
    // Eased, because a straight fade shows where it starts.
    for (const at of [0, 0.25, 0.5, 0.75, 1]) {
        mask.addColorStop(at, `rgb(0 0 0 / ${(1 + Math.cos(Math.PI * at)) / 2})`)
    }

    layer.globalCompositeOperation = 'destination-in'
    layer.fillStyle = mask
    layer.fillRect(0, 0, width / paint.scale, height / paint.scale)
    context.drawImage(sheet, 0, 0, width / paint.scale, height / paint.scale)
}

function drawBackground(context: Context, input: PaintInput) {
    const { index, layout, look, scene, shots } = input
    const { height, width } = layout.size

    context.fillStyle = toHex(look.background)
    context.fillRect(0, 0, width, height)

    if (scene !== null) {
        const crop = cropFor(scene, { count: shots.length, index, size: layout.size })

        context.drawImage(scene.image, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height)
    }
}

export function paintBoard(context: Context, input: PaintInput) {
    const { layout, look, scale } = input
    const { background, ink } = look
    // Tinted by what it falls on. A grey shadow looks pasted on a colour.
    const shadow = toRgb({ ...background, l: background.l * 0.35 }).join(' ')

    context.setTransform(scale, 0, 0, scale, 0, 0)
    context.imageSmoothingQuality = 'high'
    drawBackground(context, input)

    // Under the devices, which stand in front of the haze and stay clear of it.
    if (input.scene !== null && layout.headline !== null) {
        drawCloud(context, layout.headline, background, scale)
    }

    for (const device of layout.devices) {
        const shot = input.shots[device.board]

        if (shot !== undefined && device.fade === undefined) {
            paintDevice(context, device, { shot, scale, shadow })
        } else if (shot !== undefined && device.fade !== undefined) {
            drawFaded(context, device, device.fade, { shot, scale, shadow })
        }
    }

    if (layout.headline !== null && input.withoutHeadline !== true) {
        drawHeadline(context, layout.headline, toHex(ink), input.fontFamily)
    }
}
