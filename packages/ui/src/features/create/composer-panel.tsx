import { motion, type Transition } from 'motion/react'
import { type FormEvent, type RefObject, useCallback, useRef } from 'react'

import { AssetDropOverlay, useAssetDropzone } from './asset-dropzone'
import { useAssetFilePicker } from './asset-picker'
import { ComposerAttachments } from './composer-attachments'
import { ComposerToolbar } from './composer-toolbar'
import { PromptLine } from './prompt-line'
import type { Composer } from './use-composer'
import { usePromptKeys } from './use-prompt-keys'
import type { Sending } from './use-send'

/** Shared with the toolbar's own reflow, so the whole panel moves as one. */
const PANEL_MOTION: Transition = { type: 'spring', stiffness: 620, damping: 42, mass: 0.7 }

export interface ComposerPanelProps {
    readonly composer: Composer
    readonly sending: Sending
    readonly fieldRef: RefObject<HTMLTextAreaElement | null>
    readonly focusPrompt: () => void
}

/**
 * The glass bar: the attached files, the line to type on and the controls.
 *
 * It is layout-animated on the same spring as the controls inside it. Without
 * that, a prompt spilling onto a second line resized the panel instantly while
 * the toolbar, which animates, caught up a beat later, and the two moving at
 * different speeds read as a stutter.
 */
export function ComposerPanel({ composer, fieldRef, focusPrompt, sending }: ComposerPanelProps) {
    const { assets } = composer
    const { blocker, keyRequest, send } = sending
    const { add, capabilities } = assets

    const formRef = useRef<HTMLFormElement>(null)
    const picker = useAssetFilePicker(capabilities, add)
    const dropzone = useAssetDropzone(capabilities, add, formRef)
    const handleKeyDown = usePromptKeys(composer, send, formRef)

    const handleSubmit = useCallback(
        (event: FormEvent<HTMLFormElement>) => {
            event.preventDefault()
            send()
        },
        [send],
    )

    return (
        <motion.form
            aria-label="Create with AI"
            className="glass w-full rounded-[1.75rem] p-3"
            layout
            onSubmit={handleSubmit}
            ref={formRef}
            transition={PANEL_MOTION}
        >
            <ComposerAttachments assets={assets} onOpen={picker.open} />

            <PromptLine
                composer={composer}
                fieldRef={fieldRef}
                onKeyDown={handleKeyDown}
                picker={picker}
            />

            <ComposerToolbar
                blocker={blocker}
                composer={composer}
                focusPrompt={focusPrompt}
                onLocked={keyRequest.unlock}
            />

            <AssetDropOverlay dropzone={dropzone} />
        </motion.form>
    )
}
