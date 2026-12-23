import { useCallback, useMemo } from 'react'

import { fitPhoto } from '../fit-photo'
import { PICTURE_MODEL } from '../template-model'
import type { Shot } from '../template-set'
import { useBriefSet, type BriefTemplate } from '../use-brief-set'
import type { ShotRequest } from '../use-render-queue'
import {
    followUpsOf,
    heroOf,
    shownShots,
    websiteSet,
    withFollowUps,
    type WebsiteSet,
} from './website-set'
import { directionPrompt, followUpPrompt } from './website-shots'

/** The chosen direction as a reference: smaller, so four requests with it go out quickly. */
async function heroReference(hero: Blob): Promise<File> {
    const original = new File([hero], 'main-picture', { type: hero.type })
    const small = await fitPhoto(original).catch(() => original)

    return new File([small], 'main-picture', { type: small.type })
}

async function websiteRequest(shot: Shot, set: WebsiteSet): Promise<ShotRequest> {
    const { photos, text } = set.brief
    const hero = heroOf(set, shot)?.photo?.file

    return hero === undefined
        ? {
              prompt: directionPrompt(text, shot.scene, photos.length),
              references: photos.map((photo) => photo.file),
          }
        : { prompt: followUpPrompt(text, shot.scene), references: [await heroReference(hero)] }
}

const WEBSITE: BriefTemplate<WebsiteSet> = {
    maxPhotos: 3,
    model: PICTURE_MODEL,
    plan: websiteSet,
    request: websiteRequest,
}

/** The website set: three directions, one choice and everything that follows from it. */
export function useWebsiteSet() {
    const template = useBriefSet(WEBSITE)
    const { change, make } = template
    // The rest of a direction can outlive all three of them, with nothing left to show it from.
    const set = shownShots(template.set).length === 0 ? null : template.set

    const pick = useCallback(
        (id: string) => {
            change((current) => ({ ...current, picked: id }))
        },
        [change],
    )

    const picked = set?.picked ?? null

    /** Makes the rest of the pictures for the chosen direction. */
    const follow = useCallback(() => {
        if (picked === null) {
            return
        }

        const next = change((current) => withFollowUps(current, picked))

        if (next !== null) {
            make(followUpsOf(next).map((shot) => shot.id))
        }
    }, [change, make, picked])

    return useMemo(() => ({ ...template, set, pick, follow }), [follow, pick, set, template])
}

export type WebsiteApi = ReturnType<typeof useWebsiteSet>
