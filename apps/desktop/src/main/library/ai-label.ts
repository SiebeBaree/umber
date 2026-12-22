import { jpegXmp } from './jpeg'
import { pngXmp } from './png'
import { webpXmp } from './webp'
import { labelled } from './xmp'

/**
 * Most makers sign their files or say in them that a model made them. The few
 * that do neither get the standard label, so the picture still says what it is
 * after it left Umber. A file with any mark of its own stays as it came: a
 * signature covers every byte, and one changed byte breaks it.
 */

/** The label itself, in either spelling, and the pointer to a signature kept online. */
const MARKS = ['DigitalSourceType', 'digitalsourcetype', 'dcterms:provenance']

/** Content Credentials (C2PA) sit in JUMBF: a `jumb` box that opens with a `jumd` box. */
function hasJumbf(file: Buffer): boolean {
    for (let at = file.indexOf('jumd'); at !== -1; at = file.indexOf('jumd', at + 1)) {
        if (at >= 8 && file.toString('latin1', at - 8, at - 4) === 'jumb') return true
    }
    return false
}

/** The file with the AI label where it had no origin mark, or the very same bytes. */
export function withAiLabel(file: Buffer): Buffer {
    const slot = pngXmp(file) ?? jpegXmp(file) ?? webpXmp(file)
    if (slot === null || hasJumbf(file) || MARKS.some((mark) => file.includes(mark))) return file
    const packet = labelled(slot.packet)
    return (packet === null ? null : slot.write(packet)) ?? file
}
