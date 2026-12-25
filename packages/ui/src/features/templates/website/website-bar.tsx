import { useCallback, useMemo } from 'react'

import { BriefBar } from '../brief-bar'
import { pngFiles } from '../export-set'
import type { BarStep } from '../template-bar'
import { PICTURE_MODEL } from '../template-model'
import { useTemplates } from '../templates-context'
import { useBriefStep } from '../use-brief-step'
import type { WebsiteApi } from './use-website-set'
import { directionsOf, followUpsOf, shownShots, websiteStage, type WebsiteSet } from './website-set'
import { DIRECTIONS, FOLLOW_UPS } from './website-shots'

/** The chosen direction as `hero.png`, then everything made for it. */
function websiteFiles(set: WebsiteSet) {
    return pngFiles([
        ...directionsOf(set)
            .filter((shot) => shot.id === set.picked)
            .map((shot) => ({ name: 'hero', shot })),
        ...followUpsOf(set).map((shot) => ({ name: shot.card.id, shot })),
    ])
}

/** What the button does right now: the shared steps, and asking for the rest in between. */
function useWebsiteStep({ brief, busy, follow, make, set, start }: WebsiteApi): BarStep | null {
    const stage = websiteStage(set, brief)
    const files = useCallback(() => (set === null ? Promise.resolve([]) : websiteFiles(set)), [set])
    const exportAs = useMemo(() => ({ name: 'website-pictures.zip', files }), [files])

    const shared = useBriefStep({
        brief,
        busy,
        cards: DIRECTIONS,
        complete: brief.text.trim() !== '',
        exportAs,
        make,
        shown: shownShots(set),
        // Between the directions and the rest there is nothing shared to do.
        stage: stage === 'pick' || stage === 'follow' ? 'busy' : stage,
        start,
    })

    return stage === 'follow'
        ? {
              label: 'Make the rest',
              run: follow,
              paid: true,
              price: { cards: FOLLOW_UPS, references: 1 },
          }
        : shared
}

/** One sentence, a picture or two for the look, and the button that moves the set along. */
export function WebsiteBar() {
    const { website } = useTemplates()
    const step = useWebsiteStep(website)

    return (
        <BriefBar
            brief={website.brief}
            model={PICTURE_MODEL}
            photosLabel="Add pictures with the look you like"
            placeholder="A booking app for small dance schools"
            step={step}
            textLabel="What the website is about"
        />
    )
}
