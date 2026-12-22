import { useCallback, type RefObject } from 'react'

import type { ComposerSource } from '../create/source'
import { useGeneration } from '../generate/generation-context'
import { useNotifications } from '../notifications/notifications-context'
import { nextVersion, rootOf } from './place'
import { editSettingsOf, fileOf, frameOf } from './source-of'
import type { Place } from './use-place'

/** The clip on show, or null with a picture there. */
export function clipIn(stage: RefObject<HTMLElement | null>): HTMLVideoElement | null {
    return stage.current?.querySelector('video') ?? null
}

/** Takes the picture on show, or the frame its clip stands at, to a composer. */
export function useBeginEdit(
    { current, pool }: Place,
    stage: RefObject<HTMLElement | null>,
    setSource: (source: ComposerSource) => void,
): () => void {
    const { jobs } = useGeneration()
    const { notify } = useNotifications()

    return useCallback(() => {
        const begin = async () => {
            const clip = clipIn(stage)

            setSource({
                file: await (clip === null ? fileOf(current) : frameOf(clip)),
                parentId: current.id,
                rootId: rootOf(current),
                version: nextVersion(current, pool, jobs),
                mode: current.kind,
                settings: editSettingsOf(current),
            })
        }

        begin().catch(() => notify('Umber could not open this file', 'Try again.'))
    }, [current, jobs, notify, pool, setSource, stage])
}
