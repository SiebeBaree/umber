import type { ReactNode } from 'react'

import { cn } from '../../lib/cn'

/** Opens and closes what is in it by height, without anyone measuring anything. */
export function Reveal({
    children,
    open,
}: {
    readonly children: ReactNode
    readonly open: boolean
}) {
    return (
        <div
            className={cn(
                'grid transition-[grid-template-rows,opacity] duration-450 ease-settle',
                open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr] opacity-0',
            )}
            inert={!open}
        >
            <div className="min-h-0 overflow-hidden">{children}</div>
        </div>
    )
}
