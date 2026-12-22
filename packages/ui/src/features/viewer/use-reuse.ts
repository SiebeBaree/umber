import { useNavigate } from '@tanstack/react-router'
import { useCallback } from 'react'

import { useDraft } from '../create/draft-context'
import type { Creation } from '../gallery/records'
import { settingsOf } from './source-of'
import { useViewer } from './viewer-context'

/** Puts what made a creation back in Create's composer, and goes there. */
export function useReuse(creation: Creation): () => void {
    const { load } = useDraft()
    const { close } = useViewer()
    const navigate = useNavigate()

    return useCallback(() => {
        load({
            mode: creation.kind,
            prompt: creation.prompt,
            settings: settingsOf(creation),
        })
        close()
        void navigate({ to: '/' })
    }, [close, creation, load, navigate])
}
