import { useEffect, useEffectEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react'

import { track } from '../features/analytics/track'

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
     * ⌘1 means "go to New" even mid-prompt.
     */
    readonly whileTyping?: boolean
    /** Whether it fires in a field too as long as that is empty, so there are no words it can be about. */
    readonly whileEmpty?: boolean
    /** Whether holding the key down goes on. Off by default, so one press is one action. */
    readonly repeats?: boolean
}

/** True when the key went to somewhere the user is entering text. */
export function isTypingTarget(target: EventTarget | null): boolean {
    return (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable)
    )
}

function isEmptyField(target: EventTarget | null): boolean {
    return (
        (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) &&
        target.value === ''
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

    // Space presses the button that the keyboard is on.
    if (shortcut.key === ' ' && event.target instanceof HTMLButtonElement) {
        return !event.target.matches(':focus-visible')
    }

    return (
        shortcut.whileTyping === true ||
        !isTypingTarget(event.target) ||
        (shortcut.whileEmpty === true && isEmptyField(event.target))
    )
}

/**
 * For whatever opens over the page, as its `onEscapeKeyDown`: the Escape that
 * closes a menu or a dialog must not also back out of something behind it.
 */
export function keepFromShortcuts(event: KeyboardEvent): void {
    event.stopPropagation()
}

/** An Enter that is meant: not one held down, and not one that confirms a word in a Japanese, Chinese or Korean input method. */
export function isMeantEnter({ key, nativeEvent, repeat }: ReactKeyboardEvent): boolean {
    return key === 'Enter' && !repeat && !nativeEvent.isComposing
}

/** For something on the page that can be called off: an Escape inside it does only that. */
export function onEscape(cancel: () => void) {
    return (event: ReactKeyboardEvent) => {
        if (event.key === 'Escape') {
            event.stopPropagation()
            cancel()
        }
    }
}

/** A question over the page takes every key, and an open panel the bare ones that are pressed in it. */
export function isTaken({ target }: KeyboardEvent, { meta }: Shortcut): boolean {
    return (
        document.querySelector('[data-question]') !== null ||
        (meta !== true && target instanceof Element && target.closest('[role=dialog]') !== null)
    )
}

/** "meta+shift+z", the same on every system. */
function spelledOut({ key, meta, shift }: Shortcut): string {
    return [meta && 'meta', shift && 'shift', key.toLowerCase()].filter(Boolean).join('+')
}

/**
 * Runs `handler` when the shortcut is pressed anywhere in the app. `shortcut` is
 * expected to be a module-level constant: the listener is bound to its identity.
 */
export function useShortcut(shortcut: Shortcut, handler: () => void, enabled = true): void {
    const run = useEffectEvent(handler)

    useEffect(() => {
        if (!enabled) {
            return
        }

        const onKeyDown = (event: KeyboardEvent) => {
            if (matchesShortcut(event, shortcut) && !isTaken(event, shortcut)) {
                // Claimed before the browser acts on it: ⌘⌫ is Back in a plain
                // browser window, and `/` opens quick-find in some builds.
                event.preventDefault()
                run()

                if (!event.repeat) {
                    track({ event: 'shortcut_used', keys: spelledOut(shortcut) })
                }
            }
        }

        window.addEventListener('keydown', onKeyDown)

        return () => window.removeEventListener('keydown', onKeyDown)
    }, [enabled, shortcut])
}
