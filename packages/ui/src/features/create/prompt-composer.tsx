import { useCallback, useRef } from 'react'

import type { StartInput } from '../generate/generation-context'
import { ConnectDialog } from '../settings/connect-dialog'
import { ComposerPanel } from './composer-panel'
import type { ComposerSource } from './source'
import { useComposer } from './use-composer'
import { useDraftIntake } from './use-draft-intake'
import { useSend } from './use-send'

export interface PromptComposerProps {
    /**
     * A picture to start from, which makes this an editor of that picture. Its
     * choices are then its own, and Create's stay as they were. Give the
     * composer a `key` that changes with the picture.
     */
    readonly source?: ComposerSource | undefined
    /** Told what was sent, right after it started. */
    readonly onSent?: ((runs: readonly StartInput[]) => void) | undefined
}

/**
 * The prompt bar at the heart of the create page: what to make, with which
 * model, in which shape, and what that will cost. Submitting hands the run to
 * the generation store; everything else here is choosing.
 *
 * The question for a key sits beside the panel, not in it: React events come
 * up through portals, so submitting a key would also send the prompt.
 */
export function PromptComposer({ onSent, source }: PromptComposerProps) {
    const composer = useComposer(source)
    const sending = useSend(composer, onSent)
    const { keyRequest } = sending

    const fieldRef = useRef<HTMLTextAreaElement>(null)
    const focusPrompt = useCallback(() => fieldRef.current?.focus(), [])
    useDraftIntake(composer, focusPrompt)

    return (
        <>
            <ComposerPanel
                composer={composer}
                fieldRef={fieldRef}
                focusPrompt={focusPrompt}
                sending={sending}
            />
            <ConnectDialog
                model={keyRequest.model}
                onConnected={keyRequest.answered}
                onOpenChange={keyRequest.setOpen}
                open={keyRequest.open}
                settings={composer.choices.settings}
                title={keyRequest.title}
            />
        </>
    )
}
