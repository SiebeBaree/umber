import { spliced, type XmpSlot } from './xmp'

const HEADER = Buffer.from('http://ns.adobe.com/xap/1.0/\0', 'latin1')
const START_OF_IMAGE = 0xffd8
const FIRST_SEGMENT = 2
const APP0 = 0xffe0
const APP1 = 0xffe1
const START_OF_SCAN = 0xffda
/** A segment holds its own length in two bytes. */
const MAX_SEGMENT = 0xffff

interface Segment {
    readonly marker: number
    readonly data: Buffer
    readonly start: number
    readonly end: number
}

/** The segments before the pixels, each a marker, a length and the data. Null when cut short. */
function segmentsOf(file: Buffer): readonly Segment[] | null {
    const segments: Segment[] = []
    for (let start = FIRST_SEGMENT; start + 4 <= file.length;) {
        const marker = file.readUInt16BE(start)
        if (marker === START_OF_SCAN) return segments
        const length = file.readUInt16BE(start + 2)
        const end = start + 2 + length
        const isMarker = marker > 0xff00 && marker < 0xffff
        if (!isMarker || length < 2 || end > file.length) return null
        segments.push({ marker, start, end, data: file.subarray(start + 4, end) })
        start = end
    }
    return null
}

function xmpSegment(packet: string): Buffer | null {
    const data = Buffer.concat([HEADER, Buffer.from(packet)])
    if (data.length + 2 > MAX_SEGMENT) return null
    const head = Buffer.alloc(4)
    head.writeUInt16BE(APP1, 0)
    head.writeUInt16BE(data.length + 2, 2)
    return Buffer.concat([head, data])
}

/** Null for anything but a whole JPEG. */
export function jpegXmp(file: Buffer): XmpSlot | null {
    if (file.length < 4 || file.readUInt16BE(0) !== START_OF_IMAGE) return null
    const segments = segmentsOf(file)
    if (segments === null) return null

    const xmp = segments.find(
        ({ data, marker }) => marker === APP1 && data.subarray(0, HEADER.length).equals(HEADER),
    )
    // Without a packet, one goes after the JFIF and Exif segments, which readers expect up front.
    const place =
        segments.find(({ marker }) => marker !== APP0 && marker !== APP1)?.start ?? FIRST_SEGMENT
    const { end, start } = xmp ?? { start: place, end: place }

    return {
        packet: xmp?.data.toString('utf8', HEADER.length),
        write: (packet) => {
            const segment = xmpSegment(packet)
            return segment === null ? null : spliced(file, start, end, segment)
        },
    }
}
