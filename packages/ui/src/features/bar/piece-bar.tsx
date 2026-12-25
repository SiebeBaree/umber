import type { RefObject } from 'react'
import { createPortal } from 'react-dom'

import { useOnLeave } from '../../lib/use-on-leave'
import { useCreate } from '../create/create-context'
import { useComposer } from '../create/use-composer'
import { isBlank } from '../create/use-drafts'
import { useSend } from '../create/use-send'
import { useGallery } from '../gallery/gallery-context'
import type { Creation } from '../gallery/records'
import { nextVersion, rootOf } from '../gallery/versions'
import { frameOf } from '../pictures/clip-frame'
import { fileOf } from '../pictures/files'
import { Still } from '../pictures/still'
import { REFERENCE } from './attached'
import { ComposerBar } from './composer-bar'
import { Hints, MOVE } from './hints'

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
    /** Where the hints go: over the bar, outside its edges. */
    readonly above: HTMLElement | null
    /** The bar is out of sight. */
    readonly isAway: boolean
}

/** Changes the picture that is open. Whatever comes back is its next version. */
export function PieceBar({ above, creation, field, isAway, picture }: PieceBarProps) {
    const { giveBack } = useCreate()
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
    useOnLeave(draft.leave)

    const pick = (hint: string) => {
        draft.change({ words: hint, mode: hint === MOVE ? 'video' : creation.kind })
        field.current?.focus()
    }

    return (
        <>
            <ComposerBar
                before={<Still className={REFERENCE} creation={creation} />}
                composer={composer}
                field={field}
                isAway={isAway}
                isBig={false}
                placeholder="What should change?"
                sending={sending}
            />
            {above === null
                ? null
                : createPortal(
                      <Hints
                          creation={creation}
                          hidden={isAway || !isBlank(draft)}
                          onPick={pick}
                      />,
                      above,
                  )}
        </>
    )
}
