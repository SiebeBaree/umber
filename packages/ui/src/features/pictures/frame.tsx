import type { ReactNode } from 'react'

import { cn } from '../../lib/cn'
import { usePlaceOfPicture, type Launch, type Level } from './use-place-of-picture'

interface FrameProps {
    /** The picture in it, or the slot one is waited for in. */
    readonly id: string
    readonly level: Level
    readonly launch?: Launch | undefined
    readonly className?: string
    readonly children: ReactNode
}

/** The edges of a picture, filling its parent. This is what flies from one place to another. */
export function Frame({ children, className, id, launch, level }: FrameProps) {
    const ref = usePlaceOfPicture(id, level, launch)

    return (
        <div
            className={cn(
                'edged absolute inset-0 origin-top-left overflow-clip rounded-tile data-flying:pointer-events-none data-flying:will-change-transform',
                className,
            )}
            data-picture={id}
            ref={ref}
        >
            {children}
        </div>
    )
}
