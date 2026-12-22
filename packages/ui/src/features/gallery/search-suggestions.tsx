import { useCallback, useMemo, type MouseEvent } from 'react'

import { useGallery } from './gallery-context'
import { folderNames } from './search-query'

const NO_WORDS: readonly string[] = []

/** The words worth offering before anything is typed: only the ones that find something. */
function useSuggestions(): readonly string[] {
    const { creations } = useGallery()

    return useMemo(() => {
        if (creations === null) {
            return NO_WORDS
        }

        const { deleted, kept } = creations

        return [
            ...(kept.some(({ favorite }) => favorite === true) ? ['Favourites'] : []),
            ...folderNames(kept),
            ...(deleted.length > 0 ? ['Deleted'] : []),
        ]
    }, [creations])
}

/** The small list under an empty search field, there while the field is in use. */
export function SearchSuggestions({ onPick }: { readonly onPick: (word: string) => void }) {
    const words = useSuggestions()

    const pick = useCallback(
        (event: MouseEvent<HTMLButtonElement>) => {
            onPick(event.currentTarget.value)
        },
        [onPick],
    )

    if (words.length === 0) {
        return null
    }

    return (
        <ul className="glass-raised mt-2 hidden max-h-[min(20rem,50vh)] w-max max-w-full min-w-44 overflow-y-auto rounded-2xl p-1.5 group-focus-within:block">
            {words.map((word) => (
                <li key={word}>
                    <button
                        className="w-full cursor-pointer truncate rounded-xl px-3 py-2 text-start text-sm outline-none hover:bg-[var(--umber-hover-tint)] focus-visible:bg-[var(--umber-hover-tint)]"
                        onClick={pick}
                        type="button"
                        value={word}
                    >
                        {word}
                    </button>
                </li>
            ))}
        </ul>
    )
}
