import { Copy, Download } from 'lucide-react'
import type { RefObject } from 'react'

import { IconButton } from '../../components/ui/button'
import { cn } from '../../lib/cn'
import type { Creation } from '../gallery/records'
import { rootOf } from '../gallery/versions'
import { Back, HeadRow } from '../navigation/head-row'
import { useShape } from '../pictures/shape'
import { LikeButton } from '../pictures/tile-actions'
import { usePictureActions } from '../pictures/use-picture-actions'
import { OpenPicture } from './open-picture'
import { Siblings, STRIP } from './siblings'
import { Trail } from './trail'
import { usePeek } from './use-peek'
import { usePiece, type Around } from './use-piece'
import { usePieceKeys } from './use-piece-keys'

function Actions({ creation }: { readonly creation: Creation }) {
    const { copy, save } = usePictureActions()

    return (
        <div className="ms-auto flex gap-1">
            <LikeButton creation={creation} keys="⌘D" />
            {creation.kind === 'image' ? (
                <IconButton icon={Copy} label="Copy" onClick={() => copy(creation)} />
            ) : null}
            <IconButton icon={Download} label="Save" onClick={() => void save([creation])} />
        </div>
    )
}

/** Everything around a picture that fills the window. */
function Dark({ isOn }: { readonly isOn: boolean }) {
    return (
        <div
            className={cn(
                'pointer-events-none absolute -inset-x-2 -top-13 -bottom-2 z-20 bg-deep transition-opacity duration-250',
                !isOn && 'opacity-0',
            )}
        />
    )
}

interface PiecePageProps {
    readonly creation: Creation
    readonly around: Around
    readonly isFull: boolean
    readonly onFill: () => void
    readonly picture: RefObject<HTMLDivElement | null>
}

/** One picture, with everything it was before and everything it can still become. */
export function PiecePage({ around, creation, isFull, onFill, picture }: PiecePageProps) {
    const piece = usePiece(creation, around)
    const shape = useShape(creation)
    const { changes, show, siblings, versions } = piece
    const [peeked, setPeeked] = usePeek(creation, versions)
    const others = siblings.filter((slot) => slot.creation !== creation)
    const room = others.length === 0 ? '100cqw' : `100cqw - ${STRIP}px`

    usePieceKeys(creation, piece, { isFull, onFill })

    return (
        <>
            <HeadRow hidden={isFull}>
                <Back />
                <Trail current={creation} onPeek={setPeeked} onPick={show} versions={versions} />
                <Actions creation={creation} />
            </HeadRow>
            <Dark isOn={isFull} />
            <div className="@container-size absolute inset-x-5 top-13 bottom-24 z-20 flex items-center justify-center">
                <div className="flex items-start gap-3">
                    <div
                        className="relative z-10 shrink-0"
                        key={rootOf(creation)}
                        style={{ aspectRatio: shape, width: `min(${room}, ${shape * 100}cqh)` }}
                    >
                        <OpenPicture
                            changes={changes}
                            creation={creation}
                            isFull={isFull}
                            onFill={onFill}
                            peeked={peeked}
                            picture={picture}
                            shape={shape}
                        />
                    </div>
                    {others.length === 0 ? null : (
                        <Siblings hidden={isFull} onPick={show} slots={others} />
                    )}
                </div>
            </div>
        </>
    )
}
