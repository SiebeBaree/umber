/** Something drawn at this size, ready to be read or saved as a file. */
export function canvasOf(
    drawing: HTMLVideoElement | ImageBitmap,
    { height, width }: { readonly width: number; readonly height: number },
): OffscreenCanvas {
    const canvas = new OffscreenCanvas(width, height)
    canvas.getContext('2d')?.drawImage(drawing, 0, 0)

    return canvas
}
