import { Search } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion, type Transition } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, type KeyboardEvent, type RefObject } from 'react'

import { useShortcut, type Shortcut } from '../../lib/use-shortcut'
import { useGallery } from './gallery-context'
import { SearchField } from './search-field'
import { parseSearch, type KnownWord } from './search-query'
import { SearchSuggestions } from './search-suggestions'

const SEARCH: Shortcut = { key: '/' }

/** What every other app calls finding something, so it works from inside the field too. */
const FIND: Shortcut = { key: 'f', meta: true, whileTyping: true }

const SPRING: Transition = { type: 'spring', stiffness: 420, damping: 40, mass: 0.8 }
const INSTANT: Transition = { duration: 0 }
const OFFSTAGE = { y: -10, opacity: 0, scale: 0.98 }
const ON_STAGE = { y: 0, opacity: 1, scale: 1 }

/** The arrow keys walk the field and the words under it as one list. */
function moveFocus(event: KeyboardEvent<HTMLElement>, step: number): void {
    const stops = [...event.currentTarget.querySelectorAll<HTMLElement>('input, button')]
    const next = stops[stops.findIndex((stop) => stop === document.activeElement) + step]

    event.preventDefault()
    next?.focus()
}

/** Escape closes the search, wherever in it the keyboard is. */
function useSearchKeys() {
    const { setSearch } = useGallery()

    return useCallback(
        (event: KeyboardEvent<HTMLElement>) => {
            if (event.key === 'Escape') {
                event.preventDefault()
                setSearch(null)
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                moveFocus(event, event.key === 'ArrowDown' ? 1 : -1)
            }
        },
        [setSearch],
    )
}

function OpenSearchBar({
    inputRef,
    known,
    search,
}: {
    readonly search: string
    readonly known: readonly KnownWord[]
    readonly inputRef: RefObject<HTMLInputElement | null>
}) {
    const { setSearch } = useGallery()
    const reducedMotion = useReducedMotion() === true
    const { filters } = useMemo(() => parseSearch(search, known), [known, search])
    const onKeyDown = useSearchKeys()

    // Ready to type when it was just opened. Coming back to the page with a
    // search still on leaves the keyboard to the wall.
    const opened = useRef(search === '')

    useEffect(() => {
        if (opened.current) {
            inputRef.current?.focus()
        }
    }, [inputRef])

    const pick = useCallback(
        (word: string) => {
            setSearch(`${word} `)
            inputRef.current?.focus()
        },
        [inputRef, setSearch],
    )

    return (
        <motion.div
            animate={ON_STAGE}
            className="overlay-surface group fixed top-19 left-1/2 z-30 w-[min(26rem,calc(100vw-3rem))] -translate-x-1/2"
            exit={OFFSTAGE}
            initial={reducedMotion ? false : OFFSTAGE}
            onKeyDown={onKeyDown}
            transition={reducedMotion ? INSTANT : SPRING}
        >
            <div className="glass-raised flex h-11 items-center gap-2.5 rounded-full ps-4 pe-5">
                <Search aria-hidden className="size-4 shrink-0 text-muted" />
                <SearchField filters={filters} onChange={setSearch} ref={inputRef} text={search} />
            </div>
            {search === '' ? <SearchSuggestions onPick={pick} /> : null}
        </motion.div>
    )
}

/**
 * The gallery's search: nothing on the wall until it is asked for, then one glass
 * field on top of it. `enabled` is off while a dialog has the keyboard.
 */
export function SearchBar({
    enabled,
    known,
}: {
    readonly enabled: boolean
    readonly known: readonly KnownWord[]
}) {
    const { search, setSearch } = useGallery()
    const inputRef = useRef<HTMLInputElement | null>(null)

    const open = useCallback(() => {
        if (search === null) {
            setSearch('')
        } else {
            inputRef.current?.select()
        }
    }, [search, setSearch])

    useShortcut(SEARCH, open, enabled)
    useShortcut(FIND, open, enabled)

    return (
        <AnimatePresence>
            {search === null ? null : (
                <OpenSearchBar inputRef={inputRef} key="search-bar" known={known} search={search} />
            )}
        </AnimatePresence>
    )
}
