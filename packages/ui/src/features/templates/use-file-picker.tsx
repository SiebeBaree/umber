import { useCallback, useRef, type ChangeEvent, type ReactNode } from 'react'

import { PHOTO_TYPES } from './fit-photo'

export interface FilePicker {
    /** Opens the system's file dialog. */
    readonly pick: () => void
    /** The hidden input behind it. Render it once, anywhere. */
    readonly input: ReactNode
}

/** Picking pictures from the computer, several at a time. */
export function useFilePicker(onPick: (files: readonly File[]) => void): FilePicker {
    const input = useRef<HTMLInputElement>(null)

    const pick = useCallback(() => {
        input.current?.click()
    }, [])

    const picked = useCallback(
        (event: ChangeEvent<HTMLInputElement>) => {
            const files = [...(event.target.files ?? [])]

            // Cleared so picking the same file again still fires a change.
            event.target.value = ''
            onPick(files)
        },
        [onPick],
    )

    return {
        pick,
        input: (
            <input
                accept={PHOTO_TYPES.join(',')}
                aria-hidden
                className="hidden"
                multiple
                onChange={picked}
                ref={input}
                tabIndex={-1}
                type="file"
            />
        ),
    }
}
