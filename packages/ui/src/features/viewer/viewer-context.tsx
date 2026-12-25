import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

import type { Creation } from '../gallery/records'

/** What the viewer was opened with. */
export interface Opened {
    readonly creation: Creation
    /** What Left and Right walk through, in the order the page behind shows it. */
    readonly siblings: readonly Creation[]
    /** Tells one opening from the next, also when both are of the same picture. */
    readonly turn: number
}

export interface ViewerApi {
    /** The last thing opened. It stays after closing, for as long as the viewer fades out. */
    readonly opened: Opened | null
    readonly isOpen: boolean
    /** Shows a creation over the whole window. The one way anything is seen at full size. */
    readonly open: (creation: Creation, siblings: readonly Creation[]) => void
    readonly close: () => void
}

const ViewerContext = createContext<ViewerApi | null>(null)

export function ViewerProvider({ children }: { readonly children: ReactNode }) {
    const [opened, setOpened] = useState<Opened | null>(null)
    const [isOpen, setIsOpen] = useState(false)

    const open = useCallback((creation: Creation, siblings: readonly Creation[]) => {
        // A clip on the page would go on playing, and be heard, behind the viewer.
        for (const clip of document.querySelectorAll('video')) {
            clip.pause()
        }

        setOpened((last) => ({ creation, siblings, turn: (last?.turn ?? 0) + 1 }))
        setIsOpen(true)
    }, [])

    const close = useCallback(() => {
        setIsOpen(false)
    }, [])

    const api = useMemo(() => ({ opened, isOpen, open, close }), [close, isOpen, open, opened])

    return <ViewerContext.Provider value={api}>{children}</ViewerContext.Provider>
}

export function useViewer(): ViewerApi {
    const api = useContext(ViewerContext)

    if (api === null) {
        throw new Error('useViewer must be used inside a ViewerProvider')
    }

    return api
}
