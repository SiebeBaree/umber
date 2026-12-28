import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'

import { IconButton } from '../../components/ui/button'
import { useGo } from './where'

interface HeadRowProps {
    readonly children: ReactNode
    /** A picture lies over it. */
    readonly hidden?: boolean
}

/** The row at the top of the sheet: where someone is, and what can be done with all of it. */
export function HeadRow({ children, hidden = false }: HeadRowProps) {
    return (
        <header
            className="absolute inset-x-3 top-1.5 z-10 flex h-9 animate-appear items-center gap-1"
            inert={hidden}
        >
            {children}
        </header>
    )
}

export function Back() {
    const { back } = useGo()

    return <IconButton icon={ArrowLeft} iconSize={19} keys="Esc" label="Back" onClick={back} />
}
