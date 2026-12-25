import { useCallback, useMemo } from 'react'

import { PORTRAIT_MODEL } from '../template-model'
import type { Shot } from '../template-set'
import type { PickedPhoto } from '../use-photo-list'
import { useRenderQueue } from '../use-render-queue'
import type { SetState } from '../use-set-state'
import { composePrompt } from './compose-prompt'
import { withRecent, type ProfilePrefs } from './profile-prefs'
import type { ProfileSet } from './profile-set'

/** One render per shot, with every photo of the person along. */
export function useProfileRenders(
    photos: readonly PickedPhoto[],
    state: SetState<ProfileSet>,
    updatePrefs: (change: (current: ProfilePrefs) => ProfilePrefs) => void,
) {
    const onLanded = useCallback(
        (shot: Shot) => {
            updatePrefs((current) => withRecent(current, shot.card.id))
        },
        [updatePrefs],
    )

    const request = useCallback(
        (shot: Shot, { platform }: ProfileSet) => ({
            prompt: composePrompt(shot, platform, photos.length),
            references: photos.map((photo) => photo.file),
        }),
        [photos],
    )

    const plan = useMemo(() => ({ model: PORTRAIT_MODEL, request, onLanded }), [onLanded, request])

    return useRenderQueue(state, plan)
}
