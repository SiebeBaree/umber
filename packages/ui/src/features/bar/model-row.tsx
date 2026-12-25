import { Check, Plus } from 'lucide-react'

import { cn } from '../../lib/cn'
import type { Model } from '../create/catalog'
import { ProviderMark } from '../create/catalog/provider-mark'
import type { ListedModel } from '../create/model-list'
import { formatCost } from '../create/pricing'
import { limitOf } from '../create/source'
import { keysThatRun } from '../keys/key-owner'

/** "Feb 10". A day on a calendar and not a moment, so no time zone may shift it. */
function dayOf(isoDate: string): string {
    return new Date(isoDate).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
    })
}

/** What a row does not say in its own line: what it needs, or what to know about it. */
function noteOf({ isLocked, model }: ListedModel, fits: boolean): string | undefined {
    if (!fits) {
        return `${limitOf(model)}.`
    }

    return isLocked ? `Needs ${keysThatRun(model)}.` : model.restriction
}

function About({ model, price }: { readonly model: Model; readonly price: number | null }) {
    const { bestFor, retirement } = model

    return (
        <>
            <span className="truncate text-soft">{bestFor}</span>
            <span className="ms-auto ps-2 whitespace-nowrap text-soft tabular-nums">
                {retirement === undefined ? formatCost(price) : `Ends ${dayOf(retirement.on)}`}
            </span>
        </>
    )
}

interface CompareProps {
    readonly name: string
    readonly isChosen: boolean
    readonly disabled: boolean
    readonly onClick: () => void
}

/** Sends the same words to this model as well. */
function Compare({ isChosen, name, ...rest }: CompareProps) {
    const Mark = isChosen ? Check : Plus

    return (
        <button
            aria-label={`${isChosen ? 'Leave out' : 'Compare with'} ${name}`}
            className={cn(
                'press grid size-8 shrink-0 place-items-center rounded-control hover:bg-fill-strong',
                isChosen ? 'text-accent' : 'text-faint group-hover/row:text-ink',
            )}
            type="button"
            {...rest}
        >
            <Mark aria-hidden size={16} />
        </button>
    )
}

interface ModelRowProps {
    readonly listed: ListedModel
    readonly price: number | null
    readonly isChosen: boolean
    readonly fits: boolean
    readonly onChoose: () => void
    /** Left out where there can be only one. */
    readonly onToggle?: (() => void) | undefined
}

export function ModelRow({ fits, isChosen, listed, onChoose, onToggle, price }: ModelRowProps) {
    const { isLocked, model } = listed
    const note = noteOf(listed, fits)
    const noteId = `${model.id}-note`

    return (
        <div
            className={cn(
                'group/row flex h-10.5 items-center rounded-tile pe-1.25 hover:bg-fill has-focus-visible:bg-fill',
                (isLocked || !fits) && 'text-soft [&_svg]:opacity-50',
            )}
            data-tip={note}
        >
            <button
                aria-describedby={note === undefined ? undefined : noteId}
                aria-pressed={isChosen}
                className="flex h-full min-w-0 flex-1 items-center gap-2.5 px-2.5 text-start focus-visible:outline-none"
                data-row
                disabled={!fits}
                onClick={({ ctrlKey, metaKey }) =>
                    onToggle && (metaKey || ctrlKey) ? onToggle() : onChoose()
                }
                type="button"
            >
                <ProviderMark className="size-4.5" provider={model.provider} />
                <span className={cn('whitespace-nowrap', isChosen && 'font-semibold')}>
                    {model.name}
                </span>
                <About model={model} price={price} />
            </button>
            <span hidden id={noteId}>
                {note}
            </span>
            {onToggle === undefined ? (
                <Check
                    aria-hidden
                    className={cn('m-2 text-accent', !isChosen && 'invisible')}
                    size={16}
                />
            ) : (
                <Compare
                    disabled={!fits}
                    isChosen={isChosen}
                    name={model.name}
                    onClick={onToggle}
                />
            )}
        </div>
    )
}
