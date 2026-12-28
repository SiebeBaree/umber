import type { RefObject } from 'react'

import { useOnLeave } from '../../lib/use-on-leave'
import { useCreate } from '../create/create-context'
import { useComposer } from '../create/use-composer'
import { isBlank } from '../create/use-drafts'
import { useSend } from '../create/use-send'
import { useStoppable } from '../create/use-stoppable'
import { useGallery } from '../gallery/gallery-context'
import type { Creation } from '../gallery/records'
import { runningFor } from '../gallery/slots'
import { nextVersion, rootOf } from '../gallery/versions'
import { useGeneration } from '../generate/generation-context'
import { frameOf } from '../pictures/clip-frame'
import { fileOf } from '../pictures/files'
import { Still } from '../pictures/still'
import { REFERENCE } from './attached'
import { ComposerBar } from './composer-bar'

type Picture = RefObject<HTMLElement | null>

/** A composer that starts from a picture instead of from nothing. */
function usePieceComposer(creation: Creation, picture: Picture) {
    const { kept } = useGallery()
    const { draftAbout } = useCreate()

    return useComposer(draftAbout(creation), {
        ratio: creation.ratio,
        parentId: creation.id,
        rootId: rootOf(creation),
        version: nextVersion(creation, kept),
        open: () => {
            const clip = picture.current?.querySelector('video')

            return clip ? frameOf(clip) : fileOf(creation)
        },
    })
}

interface PieceBarProps {
    readonly creation: Creation
    /** Where the words are typed. */
    readonly field: RefObject<HTMLTextAreaElement | null>
    /** The open picture. When it is a clip, a change starts from the frame it stands at. */
    readonly picture: Picture
    /** The bar is out of sight. */
    readonly isAway: boolean
}

/** Changes the picture that is open. Whatever comes back is its next version. */
export function PieceBar({ creation, field, isAway, picture }: PieceBarProps) {
    const { giveBack } = useCreate()
    const { jobs } = useGeneration()
    const composer = usePieceComposer(creation, picture)
    const { draft } = composer
    const { choices, mode } = draft
    const sending = useSend(composer, {
        onSent: (run, from) => {
            // The next change is up to the same model.
            draft.sendTo(run, { choices, mode })

            // Gives the keys back to the page, where the arrows walk through the pictures.
            if (from instanceof HTMLElement) {
                from.blur()
            }
        },
        onNothing: (run) => giveBack(run, creation.id),
    })
    const stoppable = useStoppable(sending, {
        jobs: isBlank(draft) ? runningFor(creation, jobs) : [],
        onStop: ([{ runId }]) => giveBack(runId, creation.id),
    })
    useOnLeave(draft.leave)

    return (
        <ComposerBar
            before={<Still className={REFERENCE} creation={creation} />}
            composer={composer}
            field={field}
            isAway={isAway}
            isBig={false}
            placeholder="What should change?"
            sending={stoppable}
        />
    )
}
