import type { ComponentProps } from 'react'

import { cn } from '../../lib/cn'

interface OpenButtonProps extends Omit<ComponentProps<'button'>, 'aria-label' | 'type'> {
    /** The words of the picture under it. */
    readonly about: string
}

/** Lies over a whole picture and opens it. The buttons on the picture stand beside it, on top. */
export function OpenButton({ about, className, ...rest }: OpenButtonProps) {
    return (
        <button
            aria-label={`Open "${about}"`}
            className={cn(
                'absolute inset-0 rounded-tile group-has-data-flying/tile:outline-none',
                className,
            )}
            type="button"
            {...rest}
        />
    )
}
