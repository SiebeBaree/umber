import { useCallback, useState } from 'react'

import { TemplateBar, type BarStep } from '../template-bar'
import { PORTRAIT_MODEL } from '../template-model'
import { showsPrompt } from '../template-set'
import { useTemplates, type ProfileApi } from '../templates-context'
import { RECIPES } from './platforms'
import { SetControls } from './set-controls'
import { YouButton } from './you-button'
import { YouDialog } from './you-dialog'

function photosLabel(count: number): string {
    return count === 1 ? '1 photo' : `${count} photos`
}

/**
 * What the button does right now. Planning is free, so nothing is asked for
 * before there is something to render: first the photos and the word that they
 * may be used, then a key.
 */
function profileStep(profile: ProfileApi, askForPhotos: () => void): BarStep {
    const { allowed, busy, count, make, plan, platform, set, you } = profile
    const references = you.photos.length

    if (set === null) {
        const card = { ratio: RECIPES[platform].ratio }

        return {
            label: `Plan ${photosLabel(count)}`,
            run: plan,
            price: { cards: Array.from({ length: count }, () => card), references },
        }
    }

    const waiting = set.shots.filter((shot) => showsPrompt(shot))

    if (waiting.length === 0) {
        return { label: 'New set', run: plan, disabled: busy }
    }

    const complete = references > 0 && allowed

    return {
        label: `Make ${photosLabel(waiting.length)}`,
        run: complete
            ? () => {
                  make(waiting.map((shot) => shot.id))
              }
            : askForPhotos,
        paid: complete,
        disabled: !you.ready,
        price: { cards: waiting.map((shot) => shot.card), references },
    }
}

/** Whose face, which profile, how many, and the button that moves the set along. */
export function ProfileBar() {
    const { profile } = useTemplates()
    const [youOpen, setYouOpen] = useState(false)

    const openYou = useCallback(() => {
        setYouOpen(true)
    }, [])

    return (
        <>
            <TemplateBar model={PORTRAIT_MODEL} step={profileStep(profile, openYou)}>
                <YouButton onOpen={openYou} />
                <SetControls />
            </TemplateBar>
            <YouDialog onOpenChange={setYouOpen} open={youOpen} />
        </>
    )
}
