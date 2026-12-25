import { useRef, useState } from 'react'

import { useDropGuard } from '../../lib/drag-drop'
import { useLast } from '../../lib/use-last'
import { Bar } from '../bar/bar'
import { useWhere, type Where } from '../navigation/where'
import { NewPage } from '../new/new-page'
import { Pages } from './pages'
import { Sheet } from './sheet'
import { Strip } from './strip'
import { Toast } from './toast'
import { useTuckAway } from './tuck-away'
import { useCreationAt } from './use-creation-at'
import { useNavigationKeys } from './use-navigation-keys'
import { useNews } from './use-news'
import { useStepBack } from './use-step-back'

/** Where a notice stands: over the bar and the hints, or at the bottom of a page without. */
function toastAt(where: Where): string {
    if (where.page === 'new' || where.page === 'settings') {
        return '-translate-y-7'
    }

    return where.piece === undefined
        ? '-translate-y-[calc(var(--bar-height)+38px)]'
        : '-translate-y-[calc(var(--bar-height)+76px)]'
}

/**
 * The window: a page to start on, a sheet that comes up over it for everything
 * else, and the bar in front of both.
 */
export function AppWindow() {
    const where = useWhere()
    const onSheet = useLast(where.page === 'new' ? null : where, { page: 'gallery' })
    const creation = useCreationAt(where)
    const [isFull, setFull] = useState(false)
    const picture = useRef<HTMLDivElement>(null)
    const galleryButton = useRef<HTMLButtonElement>(null)
    const news = useNews(where)

    if (isFull && creation === undefined) {
        setFull(false)
    }

    useDropGuard()
    useNavigationKeys()
    useTuckAway(galleryButton)
    useStepBack(where, isFull, () => setFull(false))

    return (
        <div className="relative h-full overflow-clip">
            <div aria-hidden className="backdrop absolute inset-0" />
            <NewPage isAway={where.page !== 'new'} />
            <Sheet onTop={isFull} up={where.page !== 'new'} where={onSheet}>
                <Pages
                    isFull={isFull}
                    onFill={() => setFull(!isFull)}
                    picture={picture}
                    where={onSheet}
                />
            </Sheet>
            <Strip galleryRef={galleryButton} hasNews={news.isInGallery} hidden={isFull} />
            <Bar creation={creation} hidden={isFull} picture={picture} where={where} />
            <Toast className={toastAt(where)} />
            <output className="sr-only">{news.spoken}</output>
        </div>
    )
}
