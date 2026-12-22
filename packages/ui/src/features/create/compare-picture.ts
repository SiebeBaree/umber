/**
 * Several results as one picture: a white strip with each model's picture and,
 * under it, the name and the price. Drawn here on the computer, for pasting
 * wherever people talk about which one is best.
 */

export interface ComparePart {
    readonly url: string
    readonly name: string
    readonly detail: string
}

const COLUMN = 640
const GAP = 32
const MARGIN = 48
const CAPTION = 104
const CORNER = 20

const INK = '#1c2333'
const MUTED = '#5f6b83'

async function load(url: string): Promise<HTMLImageElement> {
    const image = new Image()
    image.src = url
    await image.decode()

    return image
}

function drawCaption(
    context: CanvasRenderingContext2D,
    { detail, name }: ComparePart,
    left: number,
    top: number,
) {
    const { fontFamily } = getComputedStyle(document.body)
    context.textBaseline = 'top'
    context.fillStyle = INK
    context.font = `600 30px ${fontFamily}`
    context.fillText(name, left, top + 28, COLUMN)
    context.fillStyle = MUTED
    context.font = `400 26px ${fontFamily}`
    context.fillText(detail, left, top + 68, COLUMN)
}

export async function comparePicture(parts: readonly ComparePart[]): Promise<Blob> {
    const images = await Promise.all(parts.map(({ url }) => load(url)))
    const heights = images.map((image) => (COLUMN * image.naturalHeight) / image.naturalWidth)
    const tallest = Math.max(...heights)

    const canvas = document.createElement('canvas')
    canvas.width = MARGIN * 2 + COLUMN * parts.length + GAP * (parts.length - 1)
    canvas.height = Math.round(MARGIN * 2 + tallest + CAPTION)

    const context = canvas.getContext('2d')

    if (context === null) {
        throw new Error('No canvas to draw on')
    }

    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)

    for (const [index, part] of parts.entries()) {
        const image = images[index]
        const height = heights[index]

        if (image === undefined || height === undefined) {
            continue
        }

        const left = MARGIN + index * (COLUMN + GAP)

        context.save()
        context.beginPath()
        context.roundRect(left, MARGIN, COLUMN, height, CORNER)
        context.clip()
        context.drawImage(image, left, MARGIN, COLUMN, height)
        context.restore()

        drawCaption(context, part, left, MARGIN + tallest)
    }

    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
            if (blob === null) {
                reject(new Error('The picture could not be made'))
            } else {
                resolve(blob)
            }
        }, 'image/png')
    })
}
