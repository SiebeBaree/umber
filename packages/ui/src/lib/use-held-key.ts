import { useEffect, useEffectEvent } from 'react'

import { isTaken, matchesShortcut, type Shortcut } from './use-shortcut'

/** How long a key is down before it is held and not typed, in milliseconds. */
const HOLD_MS = 180

interface Holding {
    /** True once it is held, false when it is let go. */
    readonly onHold: (isHeld: boolean) => void
    /** It was only a letter, of someone who types. */
    readonly onTap: (letter: string) => void
}

/** The one press there can be: it is held once the time is up, and a letter when it ends before that. */
function createPress({ onHold, onTap }: Holding) {
    let letter: string | null = null
    let timer = 0
    let isHeld = false

    return {
        isDown: () => letter !== null,
        start: (typed: string) => {
            letter = typed
            timer = window.setTimeout(() => {
                isHeld = true
                onHold(true)
            }, HOLD_MS)
        },
        end: (isTyped: boolean) => {
            clearTimeout(timer)

            if (isHeld) {
                onHold(false)
            } else if (isTyped && letter !== null) {
                onTap(letter)
            }

            letter = null
            isHeld = false
        },
    }
}

function watch(shortcut: Shortcut, holding: Holding): () => void {
    const watching = new AbortController()
    const { signal } = watching
    const press = createPress(holding)
    const isIt = ({ key }: KeyboardEvent) => key.toLowerCase() === shortcut.key

    const onKeyDown = (event: KeyboardEvent) => {
        // It goes on repeating for as long as it is down.
        if (press.isDown() && isIt(event)) {
            event.preventDefault()

            return
        }

        press.end(true)

        if (matchesShortcut(event, shortcut) && !isTaken(event, shortcut)) {
            event.preventDefault()
            press.start(event.key)
        }
    }

    // Ahead of everyone else, so a letter is in its place before the next one is typed.
    window.addEventListener('keydown', onKeyDown, { capture: true, signal })
    window.addEventListener('keyup', (event) => isIt(event) && press.end(true), { signal })
    window.addEventListener('blur', () => press.end(false), { signal })

    return () => {
        press.end(false)
        watching.abort()
    }
}

/**
 * For a letter that does something for as long as it is held down. Where typing
 * goes into the bar that same letter is needed as well, so a tap on it, or another
 * key right after it, makes it a letter like any other.
 */
export function useHeldKey(shortcut: Shortcut, holding: Holding, enabled = true): void {
    const onHold = useEffectEvent(holding.onHold)
    const onTap = useEffectEvent(holding.onTap)

    useEffect(
        () =>
            enabled
                ? watch(shortcut, {
                      onHold: (isHeld) => onHold(isHeld),
                      onTap: (letter) => onTap(letter),
                  })
                : undefined,
        [enabled, shortcut],
    )
}
