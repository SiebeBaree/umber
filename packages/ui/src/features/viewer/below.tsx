import { useEffect, useRef } from 'react'

import { PromptComposer } from '../create/prompt-composer'
import { SOURCE_QUESTIONS } from '../create/prompt-suggestions'
import type { ComposerSource } from '../create/source'
import type { Creation } from '../gallery/records'
import { Thumbnails } from './thumbnails'
import type { Viewing } from './use-viewing'

const QUESTIONS: Readonly<Record<Creation['kind'], string>> = {
    image: SOURCE_QUESTIONS.image,
    video: 'Continue from this frame',
}

/** The composer about the picture on show, ready to type in. */
function SourceComposer({
    onSent,
    source,
}: {
    readonly source: ComposerSource
    readonly onSent: () => void
}) {
    const ref = useRef<HTMLDivElement>(null)

    useEffect(() => {
        ref.current?.querySelector('textarea')?.focus()
    }, [])

    return (
        // As wide as on Create, where its controls fit on one row.
        <div className="scrim-enter w-full max-w-[60rem]" ref={ref}>
            <PromptComposer onSent={onSent} source={source} />
        </div>
    )
}

/**
 * What lies under the picture: its other versions, and a field to press. That
 * turns into the composer, which has the room to itself.
 */
export function Below({ source, stopEditing, ...place }: Viewing) {
    return (
        <div className="flex shrink-0 flex-col items-center gap-3 px-6 pt-4 pb-6">
            {source === null ? (
                <>
                    <Thumbnails {...place} />
                    <button
                        className="glass-control h-12 w-full max-w-md cursor-text rounded-full px-5 text-start text-[15px] text-muted outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        onClick={place.actions.edit}
                        type="button"
                    >
                        {QUESTIONS[place.current.kind]}
                    </button>
                </>
            ) : (
                <SourceComposer key={source.parentId} onSent={stopEditing} source={source} />
            )}
        </div>
    )
}
