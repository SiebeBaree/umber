import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '../../components/ui/button'
import { Tooltip } from '../../components/ui/tooltip'

export interface TopRowProps {
    /** One step back inside the template. Without it the arrow leaves for Templates. */
    readonly onBack?: (() => void) | undefined
    /** What goes in the middle column and the last one. */
    readonly children?: ReactNode
}

/**
 * The row under the header of every template, so the way back is always in the
 * same spot. The icons at both ends line up with the header above them, rather
 * than their round buttons.
 */
export function TopRow({ children, onBack }: TopRowProps) {
    return (
        <div className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-4 px-4 pb-2">
            <Tooltip label="Back">
                {onBack === undefined ? (
                    <Button asChild size="icon" variant="ghost">
                        <Link aria-label="Back to Templates" to="/templates">
                            <ArrowLeft aria-hidden />
                        </Link>
                    </Button>
                ) : (
                    <Button aria-label="Back" onClick={onBack} size="icon" variant="ghost">
                        <ArrowLeft aria-hidden />
                    </Button>
                )}
            </Tooltip>
            {children}
        </div>
    )
}
