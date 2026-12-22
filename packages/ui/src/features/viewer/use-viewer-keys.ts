import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'

import { isInFront } from '../../lib/in-front'
import { keepFromShortcuts, matchesShortcut, type Shortcut } from '../../lib/use-shortcut'
import type { Viewing, ViewerActions } from './use-viewing'
import { useViewer } from './viewer-context'

const KEYS: readonly (readonly [Shortcut, (actions: ViewerActions) => void])[] = [
    [{ key: 'ArrowLeft', repeats: true }, ({ walk }) => walk(-1)],
    [{ key: 'ArrowRight', repeats: true }, ({ walk }) => walk(1)],
    [{ key: 'ArrowUp' }, ({ turn }) => turn(-1)],
    [{ key: 'ArrowDown' }, ({ turn }) => turn(1)],
    [{ key: '1' }, ({ pick }) => pick(0)],
    [{ key: '2' }, ({ pick }) => pick(1)],
    [{ key: '3' }, ({ pick }) => pick(2)],
    [{ key: '4' }, ({ pick }) => pick(3)],
    [{ key: 'f' }, ({ favorite }) => favorite()],
    [{ key: 'r' }, ({ reuse }) => reuse()],
    [{ key: 'e' }, ({ edit }) => edit()],
    [{ key: 's' }, ({ takeFrame }) => takeFrame()],
    [{ key: ' ' }, ({ playOrPause }) => playOrPause()],
    [{ key: 'Backspace', meta: true }, ({ remove }) => remove()],
    [{ key: 'z', meta: true }, ({ undo }) => undo()],
]

const ESCAPE: Shortcut = { key: 'Escape', whileTyping: true }
const SEE_ORIGINAL: Shortcut = { key: 'm' }

/** Whether a key was meant for the viewer, and not for a menu, a dialog or a picker over it. */
function isFor(viewer: HTMLElement | null, { target }: KeyboardEvent): boolean {
    return (
        isInFront(viewer) &&
        target instanceof Node &&
        (target === document.body || viewer?.contains(target) === true)
    )
}

/** The player's own controls come first, and Space presses the button it is on. */
function isTaken({ defaultPrevented, key, target }: KeyboardEvent): boolean {
    return defaultPrevented || (key === ' ' && target instanceof HTMLButtonElement)
}

/** One step back per press: out of the details, then the composer, then the viewer. */
function useStepBack({ detailsOpen, setDetailsOpen, source, stopEditing }: Viewing) {
    const { close } = useViewer()

    return useCallback(() => {
        if (detailsOpen) {
            setDetailsOpen(false)
        } else if (source === null) {
            close()
        } else {
            stopEditing()
        }
    }, [close, detailsOpen, setDetailsOpen, source, stopEditing])
}

/**
 * The viewer's keyboard. It listens on the window like every other shortcut, so
 * it still answers when nothing in particular has the focus. While a prompt is
 * being written, Escape is the only key it takes.
 *
 * Returns the dialog's own way out.
 */
export function useViewerKeys(windowRef: RefObject<HTMLElement | null>, viewing: Viewing) {
    const { isOpen } = useViewer()
    const { actions, source } = viewing
    const stepBack = useStepBack(viewing)
    const latest = useRef({ actions, isOpen, source, stepBack })

    useEffect(() => {
        latest.current = { actions, isOpen, source, stepBack }
    })

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            const now = latest.current

            if (!now.isOpen || !isFor(windowRef.current, event)) {
                return
            }

            // The dialog itself handles Escape. One that comes by here closed a
            // tooltip on its way, and one press has to be enough to step back.
            if (matchesShortcut(event, ESCAPE)) {
                now.stepBack()
            } else if (now.source === null && !isTaken(event)) {
                const act = KEYS.find(([shortcut]) => matchesShortcut(event, shortcut))?.[1]

                if (act !== undefined) {
                    event.preventDefault()
                    act(now.actions)
                }
            }
        }

        window.addEventListener('keydown', onKeyDown)

        return () => {
            window.removeEventListener('keydown', onKeyDown)
        }
    }, [windowRef])

    return useCallback(
        (event: KeyboardEvent) => {
            keepFromShortcuts(event)
            event.preventDefault()
            stepBack()
        },
        [stepBack],
    )
}

/** True while M is held down. Letting go of it in another window counts too. */
export function useHoldingM(viewer: RefObject<HTMLElement | null>): boolean {
    const [holding, setHolding] = useState(false)

    useEffect(() => {
        const press = (event: KeyboardEvent) => {
            if (matchesShortcut(event, SEE_ORIGINAL) && isFor(viewer.current, event)) {
                setHolding(true)
            }
        }
        const release = (event: KeyboardEvent) => {
            if (event.key.toLowerCase() === SEE_ORIGINAL.key) {
                setHolding(false)
            }
        }
        const forget = () => {
            setHolding(false)
        }

        window.addEventListener('keydown', press)
        window.addEventListener('keyup', release)
        window.addEventListener('blur', forget)

        return () => {
            window.removeEventListener('keydown', press)
            window.removeEventListener('keyup', release)
            window.removeEventListener('blur', forget)
        }
    }, [viewer])

    return holding
}
