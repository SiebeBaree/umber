import { withAiLabel } from './ai-label'
import { extensionOf } from './file-name'

/** What the app sent, ready for the disk. Null for anything but a picture or a clip. */
export function mediaFile(bytes: Uint8Array) {
    const file = withAiLabel(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength))
    const extension = extensionOf(file)
    return extension === null ? null : { file, extension }
}
