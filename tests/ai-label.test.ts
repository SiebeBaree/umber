// @vitest-environment node
import { crc32, deflateSync } from 'node:zlib'

import { expect, test } from 'vitest'

import { withAiLabel } from '../apps/desktop/src/main/library/ai-label'

/** The smallest files of each kind, put together here so every byte is known. */

const AI = 'http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia'
const OTHER_XMP =
    '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmp:CreatorTool="A maker"/></rdf:RDF></x:xmpmeta>'
/** How Content Credentials start: a `jumb` box that opens with a `jumd` box. */
const JUMBF = Buffer.from('\0\0\0\u0028jumb\0\0\0\u001Ejumdc2pa manifest', 'latin1')

const bytes = (text: string) => Buffer.from(text, 'latin1')

function pngChunk(type: string, data: Buffer): Buffer {
    const body = Buffer.concat([bytes(type), data])
    const [length, checksum] = [Buffer.alloc(4), Buffer.alloc(4)]
    length.writeUInt32BE(data.length)
    checksum.writeUInt32BE(crc32(body))
    return Buffer.concat([length, body, checksum])
}

function png(...extra: readonly Buffer[]): Buffer {
    return Buffer.concat([
        bytes('\u0089PNG\r\n\u001A\n'),
        pngChunk('IHDR', Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 0, 0, 0, 0])),
        ...extra,
        pngChunk('IDAT', deflateSync(Buffer.from([0, 255]))),
        pngChunk('IEND', Buffer.alloc(0)),
    ])
}

function jpegSegment(marker: number, data: Buffer): Buffer {
    const head = Buffer.from([0xff, marker, 0, 0])
    head.writeUInt16BE(data.length + 2, 2)
    return Buffer.concat([head, data])
}

const JFIF = jpegSegment(0xe0, bytes('JFIF\0\u0001\u0001\0\0\u0001\0\u0001\0\0'))
const JPEG_REST = Buffer.concat([
    jpegSegment(0xdb, Buffer.alloc(65)),
    jpegSegment(0xda, Buffer.alloc(6)),
    Buffer.from([1, 2, 3, 0xff, 0xd9]),
])

function jpeg(...extra: readonly Buffer[]): Buffer {
    return Buffer.concat([Buffer.from([0xff, 0xd8]), JFIF, ...extra, JPEG_REST])
}

function webpChunk(type: string, data: Buffer): Buffer {
    const length = Buffer.alloc(4)
    length.writeUInt32LE(data.length)
    return Buffer.concat([bytes(type), length, data, Buffer.alloc(data.length % 2)])
}

function webp(...chunks: readonly Buffer[]): Buffer {
    return Buffer.concat([webpChunk('RIFF', Buffer.concat([bytes('WEBP'), ...chunks]))])
}

/** 300 by 200, see-through. */
const VP8L = webpChunk('VP8L', Buffer.from([0x2f, 0x2b, 0xc1, 0x31, 0x10, 7, 7]))
/** 300 by 200. */
const VP8 = webpChunk(
    'VP8 ',
    Buffer.from([0, 0, 0, 0x9d, 0x01, 0x2a, 0x2c, 0x01, 0xc8, 0x00, 7, 7]),
)

function pngText(packet: string, flag = 0): Buffer {
    return pngChunk(
        'iTXt',
        Buffer.concat([
            bytes('XML:com.adobe.xmp\0'),
            Buffer.from([flag, 0, 0, 0]),
            Buffer.from(packet),
        ]),
    )
}

const jpegXmp = (packet: string) =>
    jpegSegment(0xe1, Buffer.concat([bytes('http://ns.adobe.com/xap/1.0/\0'), bytes(packet)]))

test('a PNG without a mark gets the label in a valid chunk, right after its header', () => {
    const plain = png()
    const labelled = withAiLabel(plain)
    const start = 8 + 25
    const length = labelled.readUInt32BE(start)
    const body = labelled.subarray(start + 4, start + 8 + length)

    expect(body.toString('latin1', 0, 26)).toBe('iTXtXML:com.adobe.xmp\0\0\0\0\0')
    expect(body.toString()).toContain(`<Iptc4xmpExt:DigitalSourceType>${AI}<`)
    expect(labelled.readUInt32BE(start + 8 + length)).toBe(crc32(body))
    // Everything else is as it was.
    expect(
        Buffer.concat([labelled.subarray(0, start), labelled.subarray(start + 12 + length)]),
    ).toEqual(plain)
})

test('a JPEG without a mark gets the label after its JFIF header', () => {
    const plain = jpeg()
    const labelled = withAiLabel(plain)
    const start = 2 + JFIF.length
    const length = labelled.readUInt16BE(start + 2)

    expect(labelled.readUInt16BE(start)).toBe(0xffe1)
    expect(labelled.toString('latin1', start + 4, start + 33)).toBe(
        'http://ns.adobe.com/xap/1.0/\0',
    )
    expect(labelled.subarray(start, start + 2 + length).toString()).toContain(AI)
    expect(
        Buffer.concat([labelled.subarray(0, start), labelled.subarray(start + 2 + length)]),
    ).toEqual(plain)
})

test.each([
    ['lossless', VP8L, 0x14],
    ['lossy', VP8, 0x04],
])('a plain %s WebP gets the longer header that metadata needs', (_kind, picture, flags) => {
    const labelled = withAiLabel(webp(picture))

    expect(labelled.readUInt32LE(4)).toBe(labelled.length - 8)
    expect(labelled.toString('latin1', 12, 16)).toBe('VP8X')
    expect(labelled.readUInt8(20)).toBe(flags)
    expect(labelled.readUIntLE(24, 3) + 1).toBe(300)
    expect(labelled.readUIntLE(27, 3) + 1).toBe(200)
    expect(labelled.subarray(30, 30 + picture.length)).toEqual(picture)
    expect(labelled.toString('latin1', 30 + picture.length, 34 + picture.length)).toBe('XMP ')
    expect(labelled.toString()).toContain(AI)
})

test.each([
    ['PNG', png(pngText(OTHER_XMP))],
    ['JPEG', jpeg(jpegXmp(OTHER_XMP))],
    [
        'WebP',
        webp(
            webpChunk('VP8X', Buffer.from([4, 0, 0, 0, 43, 1, 0, 199, 0, 0])),
            VP8,
            webpChunk('XMP ', bytes(OTHER_XMP)),
        ),
    ],
])('a %s that says other things in XMP keeps them, in the one packet', (_kind, file) => {
    const text = withAiLabel(file).toString()
    expect(text).toContain('xmp:CreatorTool="A maker"')
    expect(text).toContain(AI)
    expect(text.split('<x:xmpmeta')).toHaveLength(2)
})

const MARKED_XMP = OTHER_XMP.replace(
    'xmp:CreatorTool="A maker"',
    'xmlns:e="http://iptc.org/std/Iptc4xmpExt/2008-02-29/" e:DigitalSourceType="x"',
)

test.each([
    ['PNG with Content Credentials', png(pngChunk('caBX', JUMBF))],
    ['PNG that already says where it came from', png(pngText(MARKED_XMP))],
    ['PNG with XMP that is compressed', png(pngText('x', 1))],
    ['PNG that is cut short', png().subarray(0, 50)],
    [
        'JPEG with Content Credentials',
        jpeg(jpegSegment(0xeb, Buffer.concat([bytes('JP\0\u0001\0\0\0\u0001'), JUMBF]))),
    ],
    ['JPEG that already says where it came from', jpeg(jpegXmp(MARKED_XMP))],
    [
        'JPEG whose XMP has no room left',
        jpeg(jpegXmp(OTHER_XMP.replace('A maker', 'a'.repeat(65_200)))),
    ],
    ['JPEG that is cut short', jpeg().subarray(0, 40)],
    ['WebP with Content Credentials', webp(VP8, webpChunk('C2PA', JUMBF))],
    ['WebP that is cut short', webp(VP8).subarray(0, 24)],
    ['clip', bytes('\0\0\0\u0018ftypisom\0\0\0\0isommp42')],
])('a %s is left byte for byte', (_kind, file) => {
    expect(withAiLabel(file)).toBe(file)
})
