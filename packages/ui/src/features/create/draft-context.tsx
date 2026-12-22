import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

import type { GenerationMode } from './catalog'
import type { ModeSettings } from './settings/schema'

/**
 * A prompt on its way to the composer from somewhere else: an example, or a
 * creation someone wants to make again. Create takes it when it shows, once.
 */
export interface Draft {
    readonly mode: GenerationMode
    readonly prompt: string
    /** Only what the source knows. The composer keeps its own value for the rest. */
    readonly settings?: Partial<ModeSettings> | undefined
    readonly references?: readonly File[] | undefined
}

interface DraftApi {
    readonly draft: Draft | null
    readonly load: (draft: Draft) => void
    /** Called by the composer once it holds the draft. */
    readonly taken: () => void
}

const DraftContext = createContext<DraftApi | null>(null)

export function DraftProvider({ children }: { readonly children: ReactNode }) {
    const [draft, setDraft] = useState<Draft | null>(null)
    const taken = useCallback(() => {
        setDraft(null)
    }, [])
    const api = useMemo(() => ({ draft, load: setDraft, taken }), [draft, taken])

    return <DraftContext.Provider value={api}>{children}</DraftContext.Provider>
}

export function useDraft(): DraftApi {
    const api = useContext(DraftContext)

    if (api === null) {
        throw new Error('useDraft must be used inside a DraftProvider')
    }

    return api
}
