import { Star } from 'lucide-react'
import { useCallback, type MouseEvent } from 'react'

import { Tooltip } from '../../../components/ui/tooltip'
import { cn } from '../../../lib/cn'
import type { Model } from '../catalog'

const PIN_CLASSES = cn(
    'flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted outline-none hover:text-ink',
    'opacity-0 group-data-active:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-accent',
)

export interface PinButtonProps {
    readonly model: Model
    readonly pinned: boolean
    /** On the row the arrows or the pointer are on. */
    readonly active: boolean
    readonly onToggle: (modelId: string) => void
}

/** Keeps a model in the group at the top. It shows on the active row only. */
export function PinButton({ active, model, onToggle, pinned }: PinButtonProps) {
    const toggle = useCallback(
        (event: MouseEvent) => {
            // The row under it would take this as choosing the model.
            event.stopPropagation()
            onToggle(model.id)
        },
        [model.id, onToggle],
    )

    return (
        <Tooltip label={pinned ? 'Unpin' : 'Pin to Yours'}>
            <button
                aria-label={pinned ? `Unpin ${model.name}` : `Pin ${model.name}`}
                className={PIN_CLASSES}
                onClick={toggle}
                tabIndex={active ? 0 : -1}
                type="button"
            >
                <Star aria-hidden className="size-3.5" fill={pinned ? 'currentColor' : 'none'} />
            </button>
        </Tooltip>
    )
}
