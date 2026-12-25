import { useEffect, type RefObject } from 'react'

import { isFocusFree } from '../../lib/focus'
import { isTypingTarget } from '../../lib/use-shortcut'

/**
 * Typing goes into the bar from anywhere on the page. A slash and Enter only move
 * there. For a slash the buttons will do in a bar without a field. Enter does
 * nothing while the words are those of last time, because a second one would pay
 * for them again. It listens to `keypress`, which there is none of when a shortcut
 * already took the key.
 */
export function useTypeAnywhere(bar: RefObject<HTMLElement | null>, enabled: boolean): void {
    useEffect(() => {
        if (!enabled) {
            return
        }

        const onKeyPress = (event: KeyboardEvent) => {
            const { ctrlKey, key, metaKey, repeat, target } = event
            const field = bar.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>(
                'textarea, input:not([type=file])',
            )
            const isUntouched = field?.dataset.untouched !== undefined
            const isEnter = key === 'Enter' && isFocusFree() && !repeat && !isUntouched
            const isElsewhere =
                target instanceof Element && target.closest('[role=dialog]') !== null

            if (
                metaKey ||
                ctrlKey ||
                isElsewhere ||
                isTypingTarget(target) ||
                (!isEnter && !/^\S$/u.test(key))
            ) {
                return
            }

            const place = key === '/' ? (field ?? bar.current?.querySelector('button')) : field
            place?.focus()

            if (key === '/' || isEnter) {
                event.preventDefault()
            } else if (isUntouched) {
                field?.select()
            }
        }

        window.addEventListener('keypress', onKeyPress)

        return () => window.removeEventListener('keypress', onKeyPress)
    }, [bar, enabled])
}
