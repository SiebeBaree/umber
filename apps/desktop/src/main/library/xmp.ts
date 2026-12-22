/** One finding place for XMP in a picture, and how to put a new packet there. */
export interface XmpSlot {
    /** The packet the file already carries. */
    readonly packet: string | undefined
    /** The whole file with `packet` in the slot, or null when it does not fit. */
    readonly write: (packet: string) => Buffer | null
}

/** Says "made by an AI model" in the words of the IPTC, which is what Instagram and others read. */
const AI_MADE = `<rdf:Description rdf:about="" xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/"><Iptc4xmpExt:DigitalSourceType>http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia</Iptc4xmpExt:DigitalSourceType></rdf:Description>`

const RDF_END = '</rdf:RDF>'

/** The id is a constant of the XMP standard. */
const NEW_PACKET = `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">${AI_MADE}${RDF_END}</x:xmpmeta><?xpacket end="w"?>`

/**
 * The packet with the AI label in it, leaving whatever else it says alone. Null
 * for a packet that is not laid out the usual way, which is better left as it is.
 */
export function labelled(packet: string | undefined): string | null {
    if (packet === undefined) return NEW_PACKET
    const end = packet.lastIndexOf(RDF_END)
    return end === -1 ? null : packet.slice(0, end) + AI_MADE + packet.slice(end)
}

/** `file` with the bytes from `start` to `end` swapped for `insert`. */
export function spliced(file: Buffer, start: number, end: number, insert: Buffer): Buffer {
    return Buffer.concat([file.subarray(0, start), insert, file.subarray(end)])
}
