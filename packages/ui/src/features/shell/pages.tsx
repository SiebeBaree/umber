import type { RefObject } from 'react'

import { useWhen } from '../../lib/use-when'
import { useGallery } from '../gallery/gallery-context'
import { GalleryPage } from '../gallery/gallery-page'
import { useGo, useIsSheetUp, type Where } from '../navigation/where'
import { PiecePage } from '../piece/piece-page'
import { RunPage } from '../run/run-page'
import { SettingsPage } from '../settings/settings-page'
import type { OnSheet } from './sheet'
import { useCreationAt } from './use-creation-at'

/** The open picture. An address of one that is gone leads to the page around it. */
function useOpenPicture(where: Where) {
    const { state } = useGallery()
    const go = useGo()
    const creation = useCreationAt(where)
    const isAsked = useIsSheetUp() && 'piece' in where && where.piece !== undefined

    useWhen(state === 'read' && isAsked && creation === undefined, () => {
        go.to(where.page === 'run' ? { page: 'run', run: where.run } : { page: 'gallery' }, {
            replace: true,
        })
    })

    return creation
}

interface PagesProps {
    readonly where: OnSheet
    readonly isFull: boolean
    readonly onFill: () => void
    readonly picture: RefObject<HTMLDivElement | null>
}

/** What lies on the sheet. The page around an open picture stays under it. */
export function Pages({ isFull, onFill, picture, where }: PagesProps) {
    const creation = useOpenPicture(where)

    if (where.page === 'settings') {
        return <SettingsPage tab={where.tab} />
    }

    return (
        <>
            {where.page === 'gallery' ? (
                <GalleryPage open={creation?.id} />
            ) : (
                <RunPage isAway={creation !== undefined} key={where.run} run={where.run} />
            )}
            {creation === undefined ? null : (
                <PiecePage
                    around={where}
                    creation={creation}
                    isFull={isFull}
                    onFill={onFill}
                    picture={picture}
                />
            )}
        </>
    )
}
