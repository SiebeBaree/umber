import { useRouterState } from '@tanstack/react-router'
import { Search } from 'lucide-react'
import { motion } from 'motion/react'
import { useCallback, type MouseEvent } from 'react'

import { Tooltip } from '../../components/ui/tooltip'
import { cn } from '../../lib/cn'
import { useGallery, useSearchable } from './gallery-context'

/** The header's round controls, so this one reads as part of their row. */
const BUTTON_CLASSES = cn(
    'no-drag glass-control flex size-10 cursor-pointer items-center justify-center rounded-full text-muted outline-none select-none',
    'hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-pressed:text-accent',
)

const APPEAR = { opacity: 0, scale: 0.9 }
const SETTLED = { opacity: 1, scale: 1 }

/** Opens the gallery's search field, and only stands in the header while there is
 * something to search. */
export function GallerySearchButton() {
    const { search, setSearch } = useGallery()
    const onGalleryPage = useRouterState({
        select: (state) => state.location.pathname === '/gallery',
    })
    const searchable = useSearchable()

    const toggle = useCallback(() => {
        setSearch(search === null ? '' : null)
    }, [search, setSearch])

    // Pressing it is no reason to take the keyboard away from the field.
    const keepFocus = useCallback((event: MouseEvent) => {
        event.preventDefault()
    }, [])

    if (!onGalleryPage || !searchable) {
        return null
    }

    return (
        <Tooltip label="Search by word, model, shape or day">
            <motion.button
                animate={SETTLED}
                aria-label="Search"
                aria-pressed={search !== null}
                className={BUTTON_CLASSES}
                initial={APPEAR}
                onClick={toggle}
                onMouseDown={keepFocus}
                type="button"
            >
                <Search aria-hidden className="size-[18px]" />
            </motion.button>
        </Tooltip>
    )
}
