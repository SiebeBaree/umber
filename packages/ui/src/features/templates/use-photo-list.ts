import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

/** A photo the user handed over, as a bar or dialog shows it and a render sends it. */
export interface PickedPhoto {
    readonly id: string
    /** An object URL over the file; owned and revoked by the list it is in. */
    readonly url: string
    /** What goes along as a reference picture. */
    readonly file: File
}

export function pickedPhoto(id: string, image: Blob, name: string): PickedPhoto {
    return {
        id,
        url: URL.createObjectURL(image),
        file: new File([image], name, { type: image.type }),
    }
}

/**
 * Photos plus the URLs they are shown through. `commit` keeps a ref in step
 * with state, so adds that land one after another each see the last, and
 * revokes the URL of whatever just left.
 */
export function usePhotoList() {
    const [photos, setPhotos] = useState<readonly PickedPhoto[]>([])
    const photosRef = useRef<readonly PickedPhoto[]>(photos)

    const commit = useCallback((next: readonly PickedPhoto[]) => {
        for (const photo of photosRef.current) {
            if (!next.includes(photo)) {
                URL.revokeObjectURL(photo.url)
            }
        }

        photosRef.current = next
        setPhotos(next)
    }, [])

    useEffect(
        () => () => {
            commit([])
        },
        [commit],
    )

    return useMemo(() => ({ photos, photosRef, commit }), [photos, commit])
}

export type PhotoList = ReturnType<typeof usePhotoList>
