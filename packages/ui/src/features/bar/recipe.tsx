import { useState } from 'react'

import {
    Popover,
    PopoverContent,
    PopoverTrigger,
    type PanelStand,
} from '../../components/ui/popover'
import { cn } from '../../lib/cn'
import { useShortcut, type Shortcut } from '../../lib/use-shortcut'
import { AspectRatioIcon } from '../create/aspect-ratio-icon'
import { ProviderMark } from '../create/catalog/provider-mark'
import type { Composer } from '../create/use-composer'
import { RecipeModels } from './recipe-models'
import { RecipeOptions } from './recipe-options'
import type { ModelChoice } from './use-model-choice'

const PICK_MODEL: Shortcut = { key: 'p', meta: true, whileTyping: true }

/** The size that goes without saying. */
const USUAL_SIZE = '1K'

/** Everything chosen, in as few signs as it takes. */
function Summary({
    composer: { choices, draft, offers, source },
}: {
    readonly composer: Composer
}) {
    const { model, settings } = choices
    const { aspectRatio, durationSeconds, outputCount, resolution } = settings
    const isAlone = offers.length === 1

    return (
        <>
            <span className="flex gap-1 text-ink">
                {offers.map(({ offer }) => (
                    <ProviderMark
                        className="size-3.75"
                        key={offer.model.id}
                        provider={offer.model.provider}
                    />
                ))}
            </span>
            {isAlone ? <span>{model.name}</span> : null}
            {source === undefined && aspectRatio !== 'first-image' ? (
                <AspectRatioIcon className="size-4.25" ratio={aspectRatio} />
            ) : null}
            {draft.mode === 'image' && source === undefined && isAlone ? (
                <span>{outputCount}</span>
            ) : null}
            {draft.mode === 'video' ? <span>{durationSeconds} s</span> : null}
            {resolution === USUAL_SIZE ? null : <span>{resolution}</span>}
        </>
    )
}

interface RecipeProps {
    readonly composer: Composer
    readonly choice: ModelChoice
    readonly panel: PanelStand
    /** The bar is out of sight, where no key may reach it. */
    readonly isAway: boolean
}

/** How it is made: the model, the shape and how many. Opens to change any of it. */
export function Recipe({ choice, composer, isAway, panel }: RecipeProps) {
    const [openedBy, setOpenedBy] = useState<'pointer' | 'keys' | null>(null)
    const names = composer.offers.map(({ offer }) => offer.model.name).join(', ')

    useShortcut(PICK_MODEL, () => setOpenedBy(openedBy === null ? 'keys' : null), !isAway)

    return (
        <Popover
            onOpenChange={(isOpen) => setOpenedBy(isOpen ? 'pointer' : null)}
            open={openedBy !== null}
        >
            <PopoverTrigger
                aria-label={`Model, shape and number, now ${names}`}
                data-keys="⌘P"
                data-tip="Pick a model"
                className={cn(
                    'press flex h-9.5 items-center gap-2.5 rounded-tile px-2.5 whitespace-nowrap text-soft tabular-nums',
                    'hover:bg-fill hover:text-ink data-[state=open]:bg-fill data-[state=open]:text-ink',
                )}
            >
                <Summary composer={composer} />
            </PopoverTrigger>
            <PopoverContent
                align="end"
                className="flex w-[min(580px,100vw-9rem)] flex-col"
                {...panel}
            >
                <RecipeModels
                    choice={choice}
                    composer={composer}
                    isSearching={openedBy === 'keys'}
                />
                <RecipeOptions composer={composer} />
            </PopoverContent>
        </Popover>
    )
}
