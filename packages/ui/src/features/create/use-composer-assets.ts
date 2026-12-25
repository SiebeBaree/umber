import { useEffectEvent, useLayoutEffect } from 'react'

import { PASSING_MS, useNotifications } from '../notifications/notifications-context'
import { fitAssets, intakeSlot, placed, toAsset, type AssetSlot } from './asset-fit'
import type { Model } from './catalog'
import { PICTURE_TYPES } from './readable-by'
import { roomFor, type AssetRoom } from './source'
import type { Draft } from './use-drafts'

/**
 * Attaching pictures to a draft, each in a slot: plain reference images, and
 * for video models the start and end frames. The slots are what the provider
 * integrations key on, so what a picture is called here is exactly what the API
 * will be told it is. The fitting rules live in `asset-fit`.
 */
export interface ComposerAssets {
    readonly room: AssetRoom
    /** Attaches files. Without a slot they go where the model has a use for them. */
    readonly add: (files: readonly File[], slot?: AssetSlot) => void
    readonly remove: (id: string) => void
}

/** Says what a change did to the set beyond what was asked, if it did anything. */
function useSay() {
    const { notify } = useNotifications()

    return (...notices: readonly (string | null)[]) => {
        const title = notices.filter((notice) => notice !== null).join(' ')

        if (title !== '') {
            notify({ title, lifetime: PASSING_MS })
        }
    }
}

/** It can be anything, so they are not called pictures. */
function skippedNotice(count: number): string | null {
    const files = count === 1 ? '1 file' : `${count} files`

    return count === 0 ? null : `Skipped ${files}. Umber takes PNG, JPEG, WebP, GIF, AVIF and BMP.`
}

export function useComposerAssets(
    { change, pictures }: Draft,
    model: Model,
    hasSource: boolean,
): ComposerAssets {
    const say = useSay()
    const room = roomFor(model, hasSource)

    const refit = useEffectEvent(() => {
        const { kept, notice } = fitAssets(pictures, room)

        if (kept !== pictures) {
            change({ pictures: kept })
        }

        say(notice)
    })

    // Another set or other room has to fit all over again, before anyone sees what does not.
    useLayoutEffect(() => {
        refit()
    }, [pictures, model.id, room.frames, room.lastFrame, room.maxReferences])

    const add = (files: readonly File[], slot = intakeSlot(room) ?? 'reference') => {
        const readable = files.filter(({ type }) => PICTURE_TYPES.includes(type))
        const added = readable.map((file) => toAsset(file, slot))

        change((now) => ({ pictures: placed(now.pictures, added, slot, room).next }))
        say(
            skippedNotice(files.length - readable.length),
            placed(pictures, added, slot, room).notice,
        )
    }

    return {
        room,
        add,
        remove: (id) =>
            change((now) => ({ pictures: now.pictures.filter((picture) => picture.id !== id) })),
    }
}
