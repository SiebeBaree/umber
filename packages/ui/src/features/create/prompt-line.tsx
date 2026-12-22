import type { KeyboardEvent, RefObject } from 'react'

import { AssetPicker, type AssetFilePicker } from './asset-picker'
import { PromptField } from './prompt-field'
import { PROMPT_SUGGESTIONS, SOURCE_QUESTIONS } from './prompt-suggestions'
import type { Composer } from './use-composer'

export interface PromptLineProps {
    readonly composer: Composer
    readonly picker: AssetFilePicker
    readonly fieldRef: RefObject<HTMLTextAreaElement | null>
    readonly onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void
}

/** The line to type on: the `+`, its hidden input and the field. */
export function PromptLine({ composer, fieldRef, onKeyDown, picker }: PromptLineProps) {
    const { assets, choices, mode, prompt, setPrompt, source } = composer

    return (
        // `items-start` keeps the `+` level with the first line of the
        // prompt rather than drifting down as the field grows.
        <div className="flex items-start gap-1 pb-1.5">
            <AssetPicker
                assets={assets.assets}
                capabilities={assets.capabilities}
                modelName={choices.model.name}
                onOpen={picker.open}
            />
            {picker.input}
            <PromptField
                fieldRef={fieldRef}
                onChange={setPrompt}
                onKeyDown={onKeyDown}
                suggestions={(source ? SOURCE_QUESTIONS : PROMPT_SUGGESTIONS)[mode]}
                value={prompt}
            />
        </div>
    )
}
