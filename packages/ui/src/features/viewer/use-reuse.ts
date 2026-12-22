import { useNavigate } from '@tanstack/react-router'
import { useCallback } from 'react'

import { useDraft } from '../create/draft-context'
import type { Creation } from '../gallery/records'
import { settingsOf } from './source-of'

/** Puts what made a creation back in Create's composer, and goes there. */
export function useReuse(creation: Creation): () => void {
    const { load } = useDraft()
    const navigate = useNavigate()

    return useCallback(() => {
        load({
            mode: creation.kind,
            prompt: creation.prompt,
            settings: settingsOf(creation),
        })
        void navigate({ to: '/' })
    }, [creation, load, navigate])
}
