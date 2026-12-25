import { useCallback, useMemo, useState } from 'react'

import { PASSING_MS, useNotifications } from '../notifications/notifications-context'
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

/** Adding one picture. False when there was no room for it. One that can't be read gets a notification. */
function useAddPhoto({ commit, photosRef }: PhotoList, max: number) {
    const { notify } = useNotifications()

    return useCallback(
        async (file: File) => {
            const full = () => photosRef.current.length >= max

            if (full()) {
                return false
            }

            try {
                const id = crypto.randomUUID()
                const image = await fitPhoto(file)

                // Others can have been added while this one was read.
                if (full()) {
                    return false
                }

                commit([
                    ...photosRef.current,
                    pickedPhoto(id, image, `picture-${id.slice(0, 8)}.jpg`),
                ])
            } catch (reason: unknown) {
                notify(
                    'This picture was not added',
                    reason instanceof Error ? reason.message : 'Umber could not read it.',
                    { lifetime: PASSING_MS },
                )
            }

            return true
        },
        [commit, max, notify, photosRef],
    )
}

/** Adding pictures, up to `max`. The rest is left out, and a notification says so. */
function useAddPhotos(list: PhotoList, max: number) {
    const { notify } = useNotifications()
    const addOne = useAddPhoto(list, max)

    // One file at a time, so they keep the order they were picked in.
    return useCallback(
        async (files: readonly File[]) => {
            const leftOut = await files.reduce(async (previous, file) => {
                const count = await previous

                return (await addOne(file)) ? count : count + 1
            }, Promise.resolve(0))

            if (leftOut > 0) {
                notify(`Up to ${max} pictures fit`, `Umber left out ${leftOut}.`, {
                    lifetime: PASSING_MS,
                })
            }
        },
        [addOne, max, notify],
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
