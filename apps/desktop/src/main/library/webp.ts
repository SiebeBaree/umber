import type { XmpSlot } from './xmp'

const HAS_XMP = 0x04
const HAS_ALPHA = 0x10

interface Chunk {
    readonly type: string
    readonly data: Buffer
}

/** RIFF chunks: a type, a length and the data, padded to an even size. Null when cut short. */
function chunksOf(file: Buffer): readonly Chunk[] | null {
    const chunks: Chunk[] = []
    let start = 12
    while (start + 8 <= file.length) {
        const length = file.readUInt32LE(start + 4)
        const data = file.subarray(start + 8, start + 8 + length)
        if (data.length < length) return null
        chunks.push({ type: file.toString('latin1', start, start + 4), data })
        start += 8 + length + (length % 2)
    }
    return start === file.length ? chunks : null
}

function toBytes({ data, type }: Chunk): Buffer {
    const head = Buffer.alloc(8)
    head.write(type, 'latin1')
    head.writeUInt32LE(data.length, 4)
    return Buffer.concat([head, data, Buffer.alloc(data.length % 2)])
}

/** The size of the picture and whether it can be see-through, from the pixels' own header. */
function shapeOf({ data, type }: Chunk) {
    if (type === 'VP8 ' && data.length >= 10) {
        return {
            width: data.readUInt16LE(6) % 0x4000,
            height: data.readUInt16LE(8) % 0x4000,
            alpha: false,
        }
    }
    if (type === 'VP8L' && data.length >= 5) {
        const bits = data.readUInt32LE(1)
        return {
            width: (bits % 0x4000) + 1,
            height: (Math.floor(bits / 0x4000) % 0x4000) + 1,
            alpha: Math.floor(bits / 0x10000000) % 2 === 1,
        }
    }
    return null
}

/** The header that announces metadata: the file's own with XMP switched on, or a new one. */
function extendedHeader(first: Chunk): Chunk | null {
    const { data: known, type } = first
    if (type === 'VP8X' && known.length === 10) {
        const data = Buffer.from(known)
        // oxlint-disable-next-line eslint/no-bitwise -- The byte is a set of flags.
        data[0] = data.readUInt8(0) | HAS_XMP
        return { type, data }
    }
    const shape = shapeOf(first)
    if (shape === null) return null
    const data = Buffer.alloc(10)
    data.writeUInt8(HAS_XMP + (shape.alpha ? HAS_ALPHA : 0), 0)
    data.writeUIntLE(shape.width - 1, 4, 3)
    data.writeUIntLE(shape.height - 1, 7, 3)
    return { type: 'VP8X', data }
}

/** Null for anything but a whole WebP. */
export function webpXmp(file: Buffer): XmpSlot | null {
    if (file.toString('latin1', 0, 4) !== 'RIFF' || file.toString('latin1', 8, 12) !== 'WEBP')
        return null
    const chunks = chunksOf(file)
    const [first] = chunks ?? []
    if (chunks === null || first === undefined) return null
    const header = extendedHeader(first)
    if (header === null) return null

    const rest = chunks.filter(({ type }) => type !== 'VP8X' && type !== 'XMP ')
    return {
        packet: chunks.find(({ type }) => type === 'XMP ')?.data.toString('utf8'),
        write: (packet) => {
            const xmp: Chunk = { type: 'XMP ', data: Buffer.from(packet) }
            const body = Buffer.concat([header, ...rest, xmp].map((chunk) => toBytes(chunk)))
            const head = Buffer.from('RIFF\0\0\0\0WEBP', 'latin1')
            head.writeUInt32LE(body.length + 4, 4)
            return Buffer.concat([head, body])
        },
    }
}
