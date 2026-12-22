/**
 * Names people can read in Finder and Explorer, made from what the picture is:
 * `2026-12-22 a white fox asleep in fresh snow`.
 */

/** Refused by Windows or macOS, or invisible in a file list. */
const UNSAFE = /[\p{C}\p{Zl}\p{Zp}<>:"/\\|?*]/gu

/** Room for a long line of words. Counted in bytes, because some disks stop a name at 255 of them. */
const MAX_BYTES = 80

/** Cuts between words where it can. A language without spaces is cut between characters. */
function shortened(text: string): string {
    let kept = ''
    for (const character of text) {
        if (Buffer.byteLength(kept + character) > MAX_BYTES) {
            const lastSpace = kept.lastIndexOf(' ')
            return lastSpace > kept.length / 2 ? kept.slice(0, lastSpace) : kept
        }
        kept += character
    }
    return kept
}

/** The name without its extension. Starting with the date keeps it clear of names Windows reserves. */
export function fileStem(prompt: string, createdAt: number): string {
    // Swedish writes dates as 2026-12-22, which sorts.
    const date = new Intl.DateTimeFormat('sv-SE').format(createdAt)
    const words = shortened(prompt.replaceAll(UNSAFE, ' ').replaceAll(/\s+/gu, ' ').trim())
    // Windows drops a dot or a space at the end, and then cannot find the file again.
    return `${date} ${words}`.replace(/[. ]+$/u, '')
}

/** The box that MP4 clips come in also holds these. Its brand says which one it is. */
const BRANDS: Readonly<Record<string, string>> = {
    'qt  ': 'mov',
    avif: 'avif',
    avis: 'avif',
    heic: 'heic',
    heix: 'heic',
    mif1: 'heif',
}

/** Goes by the file's own bytes, so the app cannot have anything but a picture or a clip written. */
export function extensionOf(file: Buffer): string | null {
    const text = (start: number, end: number) => file.toString('latin1', start, end)

    if (text(0, 8) === '\u0089PNG\r\n\u001A\n') return 'png'
    if (text(0, 3) === '\u00FF\u00D8\u00FF') return 'jpg'
    if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'webp'
    if (text(0, 4) === 'GIF8') return 'gif'
    if (text(4, 8) === 'ftyp') return BRANDS[text(8, 12)] ?? 'mp4'
    if (text(0, 4) === '\u001A\u0045\u00DF\u00A3') return 'webm'
    return null
}
