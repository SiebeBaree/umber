import type { Creation } from '../gallery/records'
import { clipAt, frameOf } from './clip-frame'

export function fileOf({ id, image }: Creation): File {
    return new File([image], id, { type: image.type })
}

/** A creation as a picture to work from. For a clip that is its first frame. */
export async function pictureOf(creation: Creation): Promise<File> {
    return creation.kind === 'image' ? fileOf(creation) : frameOf(await clipAt(creation.image))
}
