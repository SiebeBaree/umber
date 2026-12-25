import { useRef } from 'react'

import { cn } from '../../lib/cn'
import { useFadeOut } from '../../lib/use-fade-out'
import { CENTRE } from '../bar/use-spring-box'
import { ratioOf } from '../create/catalog'
import { useCreate } from '../create/create-context'
import { useGallery } from '../gallery/gallery-context'
import type { Creation } from '../gallery/records'
import { useKeyAsk } from '../keys/key-ask-context'
import { useGo } from '../navigation/where'
import { Frame } from '../pictures/frame'
import { Photo } from '../pictures/photo'
import { useProfile } from '../profile/use-profile'
import { alreadyMade } from './already-made'

const HEIGHT = 104
const WIDEST = 180
const GAP = 10

/** How wide the row of pictures gets. The bar over it is never narrower. */
const ROOM = 688

function widthOf({ ratio }: Creation): number {
    return Math.min(WIDEST, HEIGHT * ratioOf(ratio))
}

/** The ones that fit beside each other. */
function inOneRow(creations: readonly Creation[]): readonly Creation[] {
    let room = ROOM

    return creations.filter((creation) => {
        const width = widthOf(creation)
        const fits = width <= room
        room -= fits ? width + GAP : 0

        return fits
    })
}

function Found({ creation }: { readonly creation: Creation }) {
    const go = useGo()

    return (
        <button
            aria-label={`Open "${creation.prompt}"`}
            className="press relative animate-arrive rounded-tile hover:scale-103"
            onClick={() => go.to({ page: 'gallery', piece: creation.id })}
            style={{ height: HEIGHT, width: widthOf(creation) }}
            type="button"
        >
            <Frame className="shadow-lift" id={creation.id} level="strip">
                <Photo creation={creation} />
            </Frame>
        </button>
    )
}

/** What is there already for the words in the bar, right under it. */
function AlreadyMade({ found }: { readonly found: readonly Creation[] }) {
    const ref = useRef<HTMLElement>(null)
    useFadeOut(ref)

    return (
        <section
            className="absolute inset-x-0 translate-y-(--bar-height) animate-appear pt-8 transition-[translate] duration-450 ease-settle"
            ref={ref}
            style={{ top: `${CENTRE * 100}%` }}
        >
            <h2 className="pb-5.5 text-center text-ink/80">You already made</h2>
            <div className="flex justify-center gap-2.5">
                {found.map((creation) => (
                    <Found creation={creation} key={creation.id} />
                ))}
            </div>
        </section>
    )
}

/** An empty page and one question. The bar that answers it hangs over this. */
export function NewPage({ isAway }: { readonly isAway: boolean }) {
    const { composer } = useCreate()
    const { asked } = useKeyAsk()
    const { kept } = useGallery()
    const { name } = useProfile()
    const found = isAway || asked !== null ? [] : inOneRow(alreadyMade(composer.draft.words, kept))

    return (
        <div className="absolute inset-0" inert={isAway}>
            <h1
                className={cn(
                    'absolute inset-x-0 pb-7 text-center text-title font-semibold transition-[opacity,translate] duration-300 ease-settle',
                    isAway && '-translate-y-2 opacity-0 duration-150',
                )}
                style={{ bottom: `${(1 - CENTRE) * 100}%` }}
            >
                What will you create today{name === null ? '' : `, ${name}`}?
            </h1>
            {found.length === 0 ? null : <AlreadyMade found={found} />}
        </div>
    )
}
