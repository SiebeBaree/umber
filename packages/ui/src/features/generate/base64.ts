/** Files as text and back, for the APIs that carry them inside their JSON. */

export function decodeBase64Blob(b64: string, mimeType: string): Blob {
    const binary = atob(b64)
    const bytes = new Uint8Array(binary.length)

    // A plain loop, because `Uint8Array.from` takes thirty times as long and the window waits for it.
    for (let at = 0; at < binary.length; at += 1) {
        bytes[at] = binary.codePointAt(at) ?? 0
    }

    return new Blob([bytes], { type: mimeType })
}

/** So many bytes go into one call. More would not fit in its arguments. */
const CHUNK = 0x80_00

export async function encodeBase64(file: File): Promise<string> {
    const bytes = new Uint8Array(await file.arrayBuffer())
    let binary = ''

    for (let at = 0; at < bytes.length; at += CHUNK) {
        // Handing over the array itself is six times as fast as spreading it.
        // oxlint-disable-next-line unicorn/prefer-code-point -- a byte is never more than one unit
        binary += Reflect.apply(String.fromCharCode, null, bytes.subarray(at, at + CHUNK))
    }

    return btoa(binary)
}

/** A `File` as a `data:` URI, for APIs that take reference images by URL. */
export async function encodeDataUri(file: File): Promise<string> {
    const type = file.type === '' ? 'image/png' : file.type

    return `data:${type};base64,${await encodeBase64(file)}`
}
