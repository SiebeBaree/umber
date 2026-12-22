import { useMemo } from 'react'

import { ShotGrid } from '../shot-grid'
import { PORTRAIT_MODEL } from '../template-model'
import { TemplateScreen } from '../template-screen'
import { useTemplates } from '../templates-context'
import { ProfileActions } from './profile-actions'
import { ProfileBar } from './profile-bar'

/** Photos of a person for LinkedIn, Instagram or Tinder. Each card is one photo, and turns into it in place. */
export function ProfilePage() {
    const { actions, set, you } = useTemplates().profile
    const hasPhotos = you.photos.length > 0

    // Making a photo again needs the person, so it hides while there are no photos of them.
    const available = useMemo(
        () => (hasPhotos ? actions : { ...actions, redo: undefined }),
        [actions, hasPhotos],
    )

    return (
        <TemplateScreen
            Actions={ProfileActions}
            Bar={ProfileBar}
            title="Which profile needs new photos?"
            titleHidden={set !== null}
        >
            {set === null ? null : (
                <ShotGrid actions={available} model={PORTRAIT_MODEL} shots={set.shots} />
            )}
        </TemplateScreen>
    )
}
