import type { ComponentProps } from 'react'

import { cn } from '../../lib/cn'

interface OpenButtonProps extends Omit<ComponentProps<'button'>, 'aria-label' | 'type'> {
    /** The words of the picture under it. */
    readonly about: string
    /** What a click on it does, where that is not opening it. */
    readonly does?: 'Open' | 'Select'
}

/** Lies over a whole picture and opens it. The buttons on the picture stand beside it, on top. */
export function OpenButton({ about, className, does = 'Open', ...rest }: OpenButtonProps) {
    return (
        <button
            aria-label={`${does} "${about}"`}
            className={cn(
                'absolute inset-0 rounded-tile group-has-data-flying/tile:outline-none',
                className,
            )}
            type="button"
            {...rest}
        />
    )
}
