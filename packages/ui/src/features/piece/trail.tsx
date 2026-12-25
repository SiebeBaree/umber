import { ChevronRight } from 'lucide-react'
import { Fragment, useEffect, useRef } from 'react'

import { cn } from '../../lib/cn'
import type { Creation } from '../gallery/records'
import { titleOf } from './tools'

/** Everything in the row that is not a title. The titles share the rest. */
const TAKEN = 300
/** What a title gets when that is not much. */
const LEAST = 280

interface TrailProps {
    readonly versions: readonly Creation[]
    readonly current: Creation
    /** Shows a version for as long as the pointer is on it. One that only slid under it does not count. */
    readonly onPeek: (creation: Creation | null) => void
    readonly onPick: (creation: Creation) => void
}

/** How a picture came to be: what was asked for first, and every change since. */
export function Trail({ current, onPeek, onPick, versions }: TrailProps) {
    const row = useRef<HTMLElement>(null)

    useEffect(() => {
        row.current
            ?.querySelector('[aria-current]')
            ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }, [current.id])

    return (
        <nav
            aria-label="Versions"
            className="scroll-row flex items-center"
            onPointerLeave={() => onPeek(null)}
            ref={row}
        >
            {versions.map((version, at) => (
                <Fragment key={version.id}>
                    {at === 0 ? null : (
                        <ChevronRight aria-hidden className="text-faint" size={14} />
                    )}
                    <button
                        aria-current={version.id === current.id || undefined}
                        className={cn(
                            'press h-8.5 min-w-14 truncate rounded-control px-2 hover:text-ink',
                            versions.length > 1 && 'shrink-0',
                            version.id === current.id ? 'font-semibold text-ink' : 'text-soft',
                        )}
                        onClick={() => onPick(version)}
                        onPointerMove={() => onPeek(version)}
                        style={{
                            maxWidth: `max(${LEAST}px, (100vw - ${TAKEN}px) / ${versions.length})`,
                        }}
                        type="button"
                    >
                        {titleOf(version)}
                    </button>
                </Fragment>
            ))}
        </nav>
    )
}
