import { ChevronDown, ChevronRight } from 'lucide-react'
import { Fragment, useEffect, useRef, useState } from 'react'

import { Popover, PopoverTrigger } from '../../components/ui/popover'
import { cn } from '../../lib/cn'
import type { Creation } from '../gallery/records'
import { PromptPanel } from './prompt-panel'

/** Everything in the row that is not a title. The titles share the rest. */
const TAKEN = 300
/** What a title gets when that is not much. */
const LEAST = 280

const TITLE = 'press flex h-8.5 min-w-14 items-center rounded-control px-2'

/** What the open version was asked for. It opens to show all of that. */
function CurrentTitle({ creation }: { readonly creation: Creation }) {
    const [isOpen, setOpen] = useState(false)

    return (
        <Popover onOpenChange={setOpen} open={isOpen}>
            <PopoverTrigger asChild>
                <button
                    aria-current
                    className={cn(
                        TITLE,
                        'gap-1 font-semibold hover:bg-fill data-[state=open]:bg-fill',
                    )}
                    type="button"
                >
                    <span className="truncate">{creation.prompt}</span>
                    <ChevronDown aria-hidden className="text-soft" size={15} />
                </button>
            </PopoverTrigger>
            <PromptPanel creation={creation} onClose={() => setOpen(false)} />
        </Popover>
    )
}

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
                    <div
                        className={cn('flex min-w-0', versions.length > 1 && 'shrink-0')}
                        onPointerMove={() => onPeek(version)}
                        style={{
                            maxWidth: `max(${LEAST}px, (100vw - ${TAKEN}px) / ${versions.length})`,
                        }}
                    >
                        {version.id === current.id ? (
                            <CurrentTitle creation={version} />
                        ) : (
                            <button
                                className={cn(TITLE, 'text-soft hover:text-ink')}
                                onClick={() => onPick(version)}
                                type="button"
                            >
                                <span className="truncate">{version.prompt}</span>
                            </button>
                        )}
                    </div>
                </Fragment>
            ))}
        </nav>
    )
}
