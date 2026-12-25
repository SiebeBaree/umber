import { X } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'

import { cn } from '../../lib/cn'
import { urlOf } from '../../lib/url-of'
import type { AssetSlot, ComposerAsset } from '../create/asset-fit'

export const SLOT_NAMES: Readonly<Record<AssetSlot, string>> = {
    start: 'First frame',
    end: 'Last frame',
    reference: 'Reference',
}

/** The size of every small picture in the bar. */
export const REFERENCE = 'h-9.5 w-13 shrink-0 rounded-tick object-cover'

interface AttachedProps {
    readonly asset: ComposerAsset
    /** Which of the references it is, from 1. */
    readonly number: number
    readonly onRemove: () => void
}

/** One picture that goes along. Its cross shows under the pointer. */
export function Attached({ asset: { file, slot }, number, onRemove }: AttachedProps) {
    const place = useRef<HTMLSpanElement>(null)
    const name = slot === 'reference' ? `Picture ${number}` : SLOT_NAMES[slot]

    // The last one to arrive is the one to look at.
    useLayoutEffect(() => {
        const row = place.current?.parentElement

        if (row) {
            row.scrollLeft = row.scrollWidth
        }
    }, [])

    return (
        <span
            className="group/asset relative shrink-0 animate-arrive"
            data-tip={slot === 'reference' ? undefined : SLOT_NAMES[slot]}
            ref={place}
        >
            <img
                alt={name}
                className={cn('edged-still', REFERENCE)}
                draggable={false}
                src={urlOf(file)}
            />
            <button
                aria-label={`Remove ${name.toLowerCase()}`}
                className={cn(
                    'press absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-ink text-white',
                    'opacity-0 group-hover/asset:opacity-100 focus-visible:opacity-100',
                )}
                onClick={onRemove}
                type="button"
            >
                <X aria-hidden className="stroke-[2.6]" size={12} />
            </button>
        </span>
    )
}
