import { useEffect } from 'react'

import { useDraft } from './draft-context'
import type { Composer } from './use-composer'

/**
 * Takes a prompt that arrives from somewhere else, every time one does, then
 * hands the keyboard over. A composer with a source is about that picture and
 * leaves drafts for Create's.
 */
export function useDraftIntake(composer: Composer, focus: () => void) {
    const { draft, taken } = useDraft()
    const { assets, choices, comparison, mode, setMode, setPrompt, source } = composer
    const { load } = assets
    const { clear } = comparison
    const { update } = choices

    useEffect(() => {
        if (draft === null || source !== undefined) {
            return
        }

        // The settings below belong to the draft's mode, so that has to be in place first.
        if (draft.mode !== mode) {
            setMode(draft.mode)

            return
        }

        clear()
        update(draft.settings ?? {})
        load(draft.references ?? [])
        setPrompt(draft.prompt)
        taken()
        focus()
    }, [clear, draft, focus, load, mode, setMode, setPrompt, source, taken, update])
}
