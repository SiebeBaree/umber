import { type KeyboardEvent, type RefObject, useCallback } from 'react'

import { isInFront } from '../../lib/in-front'
import { useShortcut, type Shortcut } from '../../lib/use-shortcut'
import type { Composer } from './use-composer'

/** Sends from anywhere on the page, not only from the prompt. */
const SEND: Shortcut = { key: 'Enter', meta: true, whileTyping: true }

/** The keys of the prompt: Enter sends, Shift+Enter breaks the line, Up brings the last one back. */
export function usePromptKeys(
    composer: Composer,
    send: () => void,
    formRef: RefObject<HTMLFormElement | null>,
) {
    const { choices, prompt, setPrompt } = composer
    const { lastPrompt } = choices

    useShortcut(SEND, () => {
        if (isInFront(formRef.current)) {
            send()
        }
    })

    // Submitted directly rather than via `form.requestSubmit()`: a script-fired
    // submit event is not reliably redelivered to React's delegated listener in
    // every Chromium build. Cmd+Enter is left to the shortcut.
    return useCallback(
        (event: KeyboardEvent<HTMLTextAreaElement>) => {
            const modified = event.shiftKey || event.metaKey || event.ctrlKey

            if (event.key === 'Enter' && !modified) {
                event.preventDefault()
                send()
            } else if (event.key === 'ArrowUp' && prompt === '' && lastPrompt !== '') {
                event.preventDefault()
                setPrompt(lastPrompt)
            }
        },
        [lastPrompt, prompt, send, setPrompt],
    )
}
