import { X } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'

import { IconButton } from '../../components/ui/button'
import { cn } from '../../lib/cn'

/** What every line on a settings page is made of, one that opens included. */
export const ROW = 'flex min-h-13.5 w-full items-center gap-3 py-2 text-start'

/** A line that is a button as a whole. Its focus ring stays between the lines. */
export const ROW_BUTTON = 'rounded-control -outline-offset-2'

/** The middle of the sheet, where a settings page is read from top to bottom. */
export function Column({
    children,
    isWide = false,
}: {
    readonly children: ReactNode
    readonly isWide?: boolean
}) {
    return (
        <div className={cn('mx-auto w-full px-6 pt-5.5 pb-16', isWide ? 'max-w-202' : 'max-w-177')}>
            {children}
        </div>
    )
}

interface RowProps {
    readonly icon?: ReactNode
    readonly title: ReactNode
    readonly detail?: ReactNode
    /** What stands at the end of the line. */
    readonly children?: ReactNode
}

export function Row({ children, detail, icon, title }: RowProps) {
    return (
        <div className={cn(ROW, 'border-b border-line')}>
            {icon}
            <span className="shrink-0 font-semibold">{title}</span>
            {detail === undefined ? null : (
                <span className="min-w-0 truncate text-soft">{detail}</span>
            )}
            {children === undefined ? null : (
                <div className="ms-auto flex shrink-0 items-center gap-2">{children}</div>
            )}
        </div>
    )
}

/** Takes away what the line is about. Its cross ends where the line does. */
export function RemoveButton(
    props: Pick<ComponentProps<typeof IconButton>, 'disabled' | 'label' | 'onClick'>,
) {
    return <IconButton className="-me-2.25" icon={X} iconSize={16} {...props} />
}

export function Group({
    children,
    title,
}: {
    readonly title: string
    readonly children: ReactNode
}) {
    return (
        <section aria-label={title}>
            <h2 className="pt-8 pb-1.5 text-heading font-semibold">{title}</h2>
            {children}
        </section>
    )
}

export function Note({ children }: { readonly children: ReactNode }) {
    return <p className="max-w-[56ch] pt-4.5 text-soft">{children}</p>
}
