import { cva, type VariantProps } from 'class-variance-authority'
import { ArrowUpRight, type LucideIcon } from 'lucide-react'
import { Slot } from 'radix-ui'
import type { ComponentProps } from 'react'

import { cn } from '../../lib/cn'

const button = cva(
    'press inline-flex shrink-0 items-center rounded-control whitespace-nowrap disabled:pointer-events-none disabled:opacity-45',
    {
        variants: {
            look: {
                /** The usual one. */
                tonal: 'h-8.5 gap-1.5 bg-fill px-3.25 font-semibold hover:bg-fill-strong',
                /** The one thing to do here. */
                accent: 'h-8.5 gap-1.5 bg-accent px-3.25 font-semibold text-white hover:bg-accent-strong',
                /** What cannot be taken back. */
                danger: 'h-8.5 gap-1.5 bg-danger px-3.25 font-semibold text-white hover:bg-danger-strong',
                /** There when it is needed, and otherwise only text. */
                quiet: 'h-9 gap-1.75 px-3 text-soft hover:bg-fill hover:text-ink',
                icon: 'size-9 justify-center text-soft hover:bg-fill hover:text-ink',
            },
        },
        defaultVariants: { look: 'tonal' },
    },
)

interface ButtonProps extends ComponentProps<'button'>, VariantProps<typeof button> {
    /** Puts the look on the one child instead, which is how a link gets it. */
    readonly asChild?: boolean
}

export function Button({
    asChild = false,
    className,
    look,
    type = 'button',
    ...rest
}: ButtonProps) {
    const Component = asChild ? Slot.Root : 'button'

    return <Component className={cn(button({ look }), className)} type={type} {...rest} />
}

interface LinkButtonProps extends Pick<ButtonProps, 'children' | 'className' | 'look'> {
    readonly href: string
}

/** Opens a page in the browser. */
export function LinkButton({ children, href, ...rest }: LinkButtonProps) {
    return (
        <Button asChild {...rest}>
            <a href={href} rel="noreferrer" target="_blank">
                {children}
                <ArrowUpRight aria-hidden size={16} />
            </a>
        </Button>
    )
}

interface IconButtonProps extends Omit<ComponentProps<'button'>, 'aria-label' | 'children'> {
    readonly icon: LucideIcon
    /** What it does. Read out loud, and shown to whoever rests the pointer on it. */
    readonly label: string
    /** The shortcut for it, as a Mac writes it. Shown with the label. */
    readonly keys?: string | undefined
    readonly iconSize?: number
}

export function IconButton({ icon: Icon, iconSize = 18, keys, label, ...rest }: IconButtonProps) {
    return (
        <Button aria-label={label} data-keys={keys} data-tip={label} look="icon" {...rest}>
            <Icon aria-hidden size={iconSize} />
        </Button>
    )
}
