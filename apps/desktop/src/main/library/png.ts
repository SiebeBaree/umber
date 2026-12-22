import { crc32 } from 'node:zlib'

import { spliced, type XmpSlot } from './xmp'

const SIGNATURE = '\u0089PNG\r\n\u001A\n'
const KEYWORD = 'XML:com.adobe.xmp\0'
/** The keyword, then: not compressed, no method, no language and no translated keyword. */
const TEXT_HEADER = Buffer.from(`${KEYWORD}\0\0\0\0`, 'latin1')

interface Chunk {
    readonly type: string
    readonly data: Buffer
    readonly start: number
    readonly end: number
}

/** Every chunk is a length, a type, the data and a checksum. Null when the file is cut short. */
function chunksOf(file: Buffer): readonly Chunk[] | null {
    const chunks: Chunk[] = []
    for (let start = 8; start + 12 <= file.length;) {
        const end = start + 12 + file.readUInt32BE(start)
        const type = file.toString('latin1', start + 4, start + 8)
        if (end > file.length) return null
        chunks.push({ type, start, end, data: file.subarray(start + 8, end - 4) })
        if (type === 'IEND') return chunks
        start = end
    }
    return null
}

function textChunk(packet: string): Buffer {
    const body = Buffer.concat([Buffer.from('iTXt', 'latin1'), TEXT_HEADER, Buffer.from(packet)])
    const chunk = Buffer.alloc(body.length + 8)
    chunk.writeUInt32BE(body.length - 4, 0)
    body.copy(chunk, 4)
    chunk.writeUInt32BE(crc32(body), body.length + 4)
    return chunk
}

/** Null for anything but a whole PNG whose XMP, if it has any, can be read. */
export function pngXmp(file: Buffer): XmpSlot | null {
    if (file.toString('latin1', 0, 8) !== SIGNATURE) return null
    const chunks = chunksOf(file)
    const header = chunks?.[0]
    if (header === undefined) return null

    const xmp = chunks?.find(
        ({ data, type }) =>
            type === 'iTXt' && data.toString('latin1', 0, KEYWORD.length) === KEYWORD,
    )
    // Compressed or translated XMP breaks the standard, and is not worth guessing at.
    if (xmp !== undefined && !xmp.data.subarray(0, TEXT_HEADER.length).equals(TEXT_HEADER))
        return null

    // Without a packet, one goes straight after the header.
    const { end, start } = xmp ?? { start: header.end, end: header.end }
    return {
        packet: xmp?.data.toString('utf8', TEXT_HEADER.length),
        write: (packet) => spliced(file, start, end, textChunk(packet)),
    }
}
