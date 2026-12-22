import { useEffect, useRef } from 'react'

/**
 * Keyboard shortcuts, declared where the state they drive lives: the navigation
 * bindings sit in the shell, the composer's in the composer, the gallery's in
 * the gallery. A binding can then never outlive the control it stands in for,
 * which is what the settings reference promises.
 */

export interface Shortcut {
    /** The `KeyboardEvent.key` to match, compared case-insensitively. */
    readonly key: string
    /** ⌘ on macOS, Ctrl elsewhere. The two count as the same modifier. */
    readonly meta?: boolean
    readonly shift?: boolean
    /**
     * Whether the binding still fires while a field has focus. Off by default,
     * so a bare key types rather than firing. Modified bindings turn it on:
     * ⌘1 means "go to Create" even mid-prompt.
     */
    readonly whileTyping?: boolean
    /** Whether holding the key down goes on. Off by default, so one press is one action. */
    readonly repeats?: boolean
}

/** True when the key went to somewhere the user is entering text. */
function isTypingTarget(target: EventTarget | null): boolean {
    return (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable)
    )
}

/**
 * Whether this key press is the shortcut. Every modifier is checked in both
 * directions, so ⌘1 does not also answer to ⌥⌘1. Only `/` answers with Shift as
 * well, because that is how most European keyboards type it. A digit also
 * answers by its place on the keyboard: on a French one that key types `&`. A
 * key that goes to an input method, as when writing Japanese, is never one.
 */
export function matchesShortcut(event: KeyboardEvent, shortcut: Shortcut): boolean {
    if ((event.repeat && shortcut.repeats !== true) || event.altKey || event.isComposing) {
        return false
    }

    if ((event.metaKey || event.ctrlKey) !== (shortcut.meta === true)) {
        return false
    }

    if (shortcut.key !== '/' && event.shiftKey !== (shortcut.shift === true)) {
        return false
    }

    if (
        event.key.toLowerCase() !== shortcut.key.toLowerCase() &&
        event.code !== `Digit${shortcut.key}`
    ) {
        return false
    }

    return shortcut.whileTyping === true || !isTypingTarget(event.target)
}

/**
 * For whatever opens over the page, as its `onEscapeKeyDown`: the Escape that
 * closes a menu or a dialog must not also back out of something behind it.
 */
export function keepFromShortcuts(event: KeyboardEvent): void {
    event.stopPropagation()
}

/**
 * Runs `handler` when the shortcut is pressed anywhere in the app.
 *
 * `shortcut` is expected to be a module-level constant: the listener is bound
 * to its identity, and an object rebuilt every render would resubscribe on
 * every render. The handler itself is read through a ref, so it can close over
 * whatever it likes without that mattering.
 */
export function useShortcut(shortcut: Shortcut, handler: () => void, enabled = true): void {
    const handlerRef = useRef(handler)

    useEffect(() => {
        handlerRef.current = handler
    })

    useEffect(() => {
        if (!enabled) {
            return
        }

        const onKeyDown = (event: KeyboardEvent) => {
            if (!matchesShortcut(event, shortcut)) {
                return
            }

            // Claimed before the browser acts on it: ⌘⌫ is Back in a plain
            // browser window, and `/` opens quick-find in some builds.
            event.preventDefault()
            handlerRef.current()
        }

        window.addEventListener('keydown', onKeyDown)

        return () => {
            window.removeEventListener('keydown', onKeyDown)
        }
    }, [enabled, shortcut])
}
