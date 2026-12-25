/** How far a pressed pointer goes before it is more than a click. */
const SLACK = 6

export interface Follower {
    readonly move: (event: PointerEvent) => void
    /** `isDropped` is false when it was called off, with Escape or by the system. */
    readonly end: (isDropped: boolean) => void
}

/** The click that a browser sends after a drag is not one. */
function swallowClick() {
    const swallowing = new AbortController()

    window.addEventListener('click', (event) => event.stopPropagation(), {
        capture: true,
        signal: swallowing.signal,
    })
    setTimeout(() => swallowing.abort())
}

/** Waits for a pressed pointer to really move, and then tells where it goes until it is let go of. */
export function followPointer(
    { clientX, clientY }: Pick<PointerEvent, 'clientX' | 'clientY'>,
    start: () => Follower,
): void {
    const listening = new AbortController()
    const { signal } = listening
    let hasMoved = false
    let follower: Follower | null = null

    const letGo = (isDropped: boolean) => {
        delete document.body.dataset.holding
        follower?.end(isDropped)
        follower = null
    }

    const finish = (isDropped: boolean) => {
        listening.abort()

        if (hasMoved) {
            swallowClick()
            letGo(isDropped)
        }
    }

    const onMove = (event: PointerEvent) => {
        const isFar = Math.hypot(event.clientX - clientX, event.clientY - clientY) >= SLACK

        if (isFar && !hasMoved) {
            hasMoved = true
            follower = start()
            document.body.dataset.holding = ''
        }

        follower?.move(event)
    }

    const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && follower !== null) {
            event.stopPropagation()
            // The pointer is still down, and the click only comes when it goes up.
            letGo(false)
        }
    }

    window.addEventListener('pointermove', onMove, { signal })
    window.addEventListener('pointerup', () => finish(true), { signal })
    window.addEventListener('pointercancel', () => finish(false), { signal })
    window.addEventListener('keydown', onKeyDown, { capture: true, signal })
}
