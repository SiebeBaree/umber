import { useEffect, useMemo, useRef } from 'react'

import { ShotGrid } from '../shot-grid'
import { PORTRAIT_MODEL } from '../template-model'
import { TemplateScreen } from '../template-screen'
import { useTemplates } from '../templates-context'
import { ProfileActions } from './profile-actions'
import { ProfileBar } from './profile-bar'

/**
 * One button first plans and then makes, and only making costs money. So the
 * keyboard moves on to the new cards, and Enter pressed twice never pays.
 */
function useFocusOnNewPlan(plans: number) {
    const grid = useRef<HTMLUListElement>(null)
    const seen = useRef(plans)

    useEffect(() => {
        if (seen.current !== plans) {
            seen.current = plans
            // Scrolling to the grid would push the back arrow off the page.
            grid.current?.focus({ preventScroll: true })
        }
    }, [plans])

    return grid
}

/** Photos of a person for LinkedIn, Instagram or Tinder. Each card is one photo, and turns into it in place. */
export function ProfilePage() {
    const { actions, plans, set, you } = useTemplates().profile
    const grid = useFocusOnNewPlan(plans)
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
                <ShotGrid actions={available} model={PORTRAIT_MODEL} ref={grid} shots={set.shots} />
            )}
        </TemplateScreen>
    )
}
