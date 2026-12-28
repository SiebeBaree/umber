import { useEffect } from 'react'

import { useWhere, type Where } from '../navigation/where'
import { track } from './track'

/** The page by its name alone, without the ID of a run or a picture. */
function pageName(where: Where): string {
    if (where.page === 'settings') {
        return `settings/${where.tab}`
    }

    return 'piece' in where && where.piece !== undefined ? 'picture' : where.page
}

/** Counts the pages someone opens. Going from one picture to the next is still the same page. */
export function usePageViews(): void {
    const page = pageName(useWhere())

    useEffect(() => {
        track({ event: 'page_viewed', page })
    }, [page])
}
