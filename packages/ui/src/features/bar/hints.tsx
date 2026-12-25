import { cn } from '../../lib/cn'
import { useGallery } from '../gallery/gallery-context'
import type { Creation } from '../gallery/records'
import { runningFor } from '../gallery/slots'
import { versionsOf } from '../gallery/versions'
import { useGeneration } from '../generate/generation-context'
import { useKeyAsk } from '../keys/key-ask-context'

/** Something to say about a picture, for whoever has no words of their own yet. */
const HINTS = ['Just before sunset', 'Come closer', 'Black and white'] as const

/** The one that turns a picture into a video. */
export const MOVE = 'Make it move'

interface HintsProps {
    readonly creation: Creation
    readonly hidden: boolean
    readonly onPick: (words: string) => void
}

/**
 * What there is to say about a picture, as long as it was not said and nothing is
 * being made. The hints stand over the bar and only fill it in. Sending is still
 * up to the person.
 */
export function Hints({ creation, hidden, onPick }: HintsProps) {
    const { kept } = useGallery()
    const { jobs } = useGeneration()
    const { asked } = useKeyAsk()
    const used = new Set(versionsOf(creation, kept).map(({ prompt }) => prompt))
    // A video moves already, and has fewer things to ask for.
    const hints = creation.kind === 'video' ? HINTS.slice(0, 2) : [...HINTS, MOVE]
    const isHidden = hidden || asked !== null || runningFor(creation, jobs).length > 0

    return (
        <div
            className={cn(
                'absolute bottom-full left-1/2 mb-2.5 flex w-max -translate-x-1/2 gap-1 transition-opacity duration-200',
                'group-has-[[data-state=open]]/bar:pointer-events-none group-has-[[data-state=open]]/bar:opacity-0',
                isHidden && 'opacity-0',
            )}
            inert={isHidden}
        >
            {hints
                .filter((words) => !used.has(words))
                .map((words) => (
                    <button
                        className="press h-8 rounded-control px-3 text-soft hover:bg-fill hover:text-ink"
                        key={words}
                        onClick={() => onPick(words)}
                        type="button"
                    >
                        {words}
                    </button>
                ))}
        </div>
    )
}
