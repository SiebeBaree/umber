import { motion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

import { cn } from '../../lib/cn'
import { isFocusFree } from '../../lib/focus'
import { glide, SPRINGS } from '../../lib/springs'
import { sheetLift } from '../navigation/lift'
import type { Where } from '../navigation/where'

/** Moves the sheet, and says whether there is anything left of it to see. */
function useRising(up: boolean): boolean {
    const [isGone, setIsGone] = useState(!up)
    const isFirst = useRef(true)

    if (up && isGone) {
        setIsGone(false)
    }

    useLayoutEffect(() => {
        const moving = glide(
            sheetLift,
            up ? 0 : window.innerHeight,
            up ? SPRINGS.sheetUp : SPRINGS.sheetDown,
            { still: isFirst.current },
        )
        isFirst.current = false

        if (up) {
            return
        }

        let isCurrent = true
        const goAway = async () => {
            await moving

            if (isCurrent) {
                setIsGone(true)
            }
        }

        void goAway()

        return () => {
            isCurrent = false
        }
    }, [up])

    return isGone
}

/** Every page that lies on the sheet. */
export type OnSheet = Exclude<Where, { readonly page: 'new' }>

const NAMES = { gallery: 'Gallery', run: 'New pictures', settings: 'Settings' } as const

function nameOf(where: OnSheet): string {
    return 'piece' in where && where.piece !== undefined ? 'Open picture' : NAMES[where.page]
}

/** The keyboard goes on from the page someone came to. What was pressed to get there is often gone. */
function useFocusOn(where: OnSheet, up: boolean) {
    const sheet = useRef<HTMLElement>(null)

    useEffect(() => {
        if (up && isFocusFree()) {
            sheet.current?.focus({ preventScroll: true })
        }
    }, [up, where])

    return sheet
}

interface SheetProps {
    readonly children: ReactNode
    /** The page that is on it. */
    readonly where: OnSheet
    readonly up: boolean
    /** What lies on it is over the bar and the strip too, for a picture that fills the window. */
    readonly onTop: boolean
}

/**
 * The white sheet every page but New lies on. It comes up over New and goes down
 * again. What was on it goes along, and is let go of once it is out of sight. The
 * paper is a layer of its own, so its shadow is drawn once and not on every frame.
 */
export function Sheet({ children, onTop, up, where }: SheetProps) {
    const isGone = useRising(up)
    const sheet = useFocusOn(where, up)
    const place = cn(
        'absolute inset-x-2 top-13 bottom-2 will-change-transform',
        isGone && 'invisible',
    )

    return (
        <>
            <motion.div
                aria-hidden
                className={cn(place, 'z-10 rounded-sheet bg-paper shadow-lift')}
                style={{ y: sheetLift }}
            />
            <motion.main
                aria-label={nameOf(where)}
                className={cn(
                    place,
                    'outline-none',
                    // It stays on top for as long as the picture takes to leave the whole window.
                    onTop ? 'z-30' : 'z-10 [transition:z-index_0s_0.3s]',
                )}
                data-sheet
                inert={!up}
                ref={sheet}
                style={{ y: sheetLift }}
                tabIndex={-1}
            >
                {isGone ? null : children}
            </motion.main>
        </>
    )
}
