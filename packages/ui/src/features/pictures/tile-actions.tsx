import { Heart } from 'lucide-react'
import { useEffect, useRef, type ComponentProps, type ReactNode } from 'react'

import { IconButton } from '../../components/ui/button'
import { bump } from '../../lib/bump'
import { cn } from '../../lib/cn'
import type { Creation } from '../gallery/records'
import { usePictureActions } from './use-picture-actions'

/** The few buttons on a picture. They show while the pointer is on its `group/tile`. */
export function TileActions({ children }: { readonly children: ReactNode }) {
    return (
        <div
            className={cn(
                'absolute right-2 bottom-2 flex rounded-tile bg-white/94 p-0.5 opacity-0 shadow-low transition-opacity duration-150',
                'group-hover/tile:opacity-100 has-focus-visible:opacity-100 has-data-[state=open]:opacity-100',
                'group-has-data-flying/tile:hidden in-data-holding:hidden',
                // There is no room for them next to each other.
                '@max-[116px]/tile:flex-col',
            )}
        >
            {children}
        </div>
    )
}

export function TileButton({ className, ...rest }: ComponentProps<typeof IconButton>) {
    return <IconButton className={cn('size-8', className)} iconSize={16} {...rest} />
}

/** The heart. It beats once when it is given. */
export function LikeButton({
    className,
    creation,
    iconSize,
    keys,
}: {
    readonly creation: Creation
    readonly className?: string
    readonly iconSize?: number
    readonly keys?: string
}) {
    const { like } = usePictureActions()
    const button = useRef<HTMLButtonElement>(null)
    const { favorite: isLiked = false, id } = creation
    const before = useRef({ id, isLiked })

    useEffect(() => {
        if (
            button.current !== null &&
            isLiked &&
            before.current.id === id &&
            !before.current.isLiked
        ) {
            bump(button.current)
        }

        before.current = { id, isLiked }
    }, [id, isLiked])

    return (
        <IconButton
            aria-pressed={isLiked}
            className={cn(
                isLiked && 'text-accent hover:text-accent [&_svg]:fill-current',
                className,
            )}
            data-tip={isLiked ? 'Not a favourite any more' : 'Favourite'}
            icon={Heart}
            keys={keys}
            label="Favourite"
            onClick={() => like(creation)}
            ref={button}
            {...(iconSize === undefined ? {} : { iconSize })}
        />
    )
}
