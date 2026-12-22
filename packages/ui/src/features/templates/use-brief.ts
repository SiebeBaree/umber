import { useCallback, useMemo, useState } from 'react'

import { useNotifications } from '../notifications/notifications-context'
import { fitPhoto } from './fit-photo'
import { pickedPhoto, usePhotoList, type PhotoList, type PickedPhoto } from './use-photo-list'

/** What a website or product set is made from: a few words, and pictures to go by. */
export interface Brief {
    readonly text: string
    readonly photos: readonly PickedPhoto[]
}

function samePhotos(one: readonly PickedPhoto[], other: readonly PickedPhoto[]): boolean {
    return one.length === other.length && one.every(({ id }, index) => id === other[index]?.id)
}

/** Whether a set still answers what the bar says. */
export function sameBrief(one: Brief, other: Brief): boolean {
    return one.text.trim() === other.text.trim() && samePhotos(one.photos, other.photos)
}

export interface BriefApi extends Brief {
    readonly setText: (text: string) => void
    readonly add: (files: readonly File[]) => void
    readonly remove: (id: string) => void
    readonly clear: () => void
    /** Most pictures it takes. */
    readonly max: number
}

/** Adding pictures, up to `max`. One that can't be read is named in a notification and skipped. */
function useAddPhotos({ commit, photosRef }: PhotoList, max: number) {
    const { notify } = useNotifications()

    const addOne = useCallback(
        async (file: File) => {
            if (photosRef.current.length >= max) {
                return
            }

            try {
                const id = crypto.randomUUID()
                const photo = pickedPhoto(id, await fitPhoto(file), `picture-${id.slice(0, 8)}.jpg`)

                commit([...photosRef.current, photo].slice(0, max))
            } catch (reason: unknown) {
                notify(
                    'This picture was not added',
                    reason instanceof Error ? reason.message : 'Umber could not read it.',
                )
            }
        },
        [commit, max, notify, photosRef],
    )

    // One file at a time, so they keep the order they were picked in.
    return useCallback(
        (files: readonly File[]) => {
            void files.reduce(
                (previous, file) => previous.then(() => addOne(file)),
                Promise.resolve(),
            )
        },
        [addOne],
    )
}

/** The brief as it is typed. For this session only, unlike the photos of a person. */
export function useBrief(max: number): BriefApi {
    const [text, setText] = useState('')
    const list = usePhotoList()
    const { commit, photos, photosRef } = list
    const add = useAddPhotos(list, max)

    const remove = useCallback(
        (id: string) => {
            commit(photosRef.current.filter((photo) => photo.id !== id))
        },
        [commit, photosRef],
    )

    const clear = useCallback(() => {
        setText('')
        commit([])
    }, [commit])

    return useMemo(
        () => ({ text, photos, setText, add, remove, clear, max }),
        [text, photos, add, remove, clear, max],
    )
}
