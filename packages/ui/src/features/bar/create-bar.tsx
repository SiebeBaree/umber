import type { RefObject } from 'react'

import { useCreate } from '../create/create-context'
import { ComposerBar } from './composer-bar'

interface CreateBarProps {
    readonly field: RefObject<HTMLTextAreaElement | null>
    readonly isBig: boolean
    readonly isAway: boolean
}

/** The bar of New and of a run, which make something from nothing. */
export function CreateBar(place: CreateBarProps) {
    const { composer, placeholder, sending } = useCreate()

    return (
        <ComposerBar composer={composer} placeholder={placeholder} sending={sending} {...place} />
    )
}
