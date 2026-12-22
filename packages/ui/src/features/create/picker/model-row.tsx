/* eslint-disable jsx-a11y/prefer-tag-over-role, jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus --
   rows of the picker's combobox: the search field keeps the focus and handles
   the keys for whichever row is active. */
import { Check } from 'lucide-react'
import { useCallback, type MouseEvent } from 'react'

import { Tooltip } from '../../../components/ui/tooltip'
import { cn } from '../../../lib/cn'
import { ProviderMark } from '../catalog/provider-mark'
import type { Composer } from '../use-composer'
import type { PickerRow } from './groups'
import { PinButton } from './pin-button'
import { asideOf, noteOf } from './row-text'
import type { Picker } from './use-picker'

const ROW_CLASSES = cn(
    'group flex h-9 cursor-pointer items-center gap-2.5 rounded-xl px-3 text-sm outline-none select-none',
    'data-active:bg-[var(--umber-hover-tint)] aria-disabled:cursor-default',
)

export interface ModelRowProps {
    readonly row: PickerRow
    readonly composer: Composer
    readonly picker: Picker
}

interface RowNameProps {
    readonly row: PickerRow
    readonly chosen: boolean
    readonly dimmed: boolean
}

function RowName({ chosen, dimmed, row }: RowNameProps) {
    return (
        <>
            <span className={cn('truncate', chosen && 'font-semibold', dimmed && 'opacity-45')}>
                {row.model.name}
            </span>
            {chosen ? <Check aria-hidden className="size-3.5 shrink-0 text-accent" /> : null}
            <span className="min-w-0 flex-1 truncate text-[13px] text-muted">{row.job}</span>
        </>
    )
}

/** One model in the list: whose it is, its name, what it is good at and what it costs here. */
export function ModelRow({ composer, picker, row }: ModelRowProps) {
    const { model } = row
    const { press, setActiveKey } = picker
    const chosen = composer.offers.some(({ offer }) => offer.model.id === model.id)
    const full = picker.full && !chosen
    const note = noteOf(row, composer, full)
    const active = picker.active?.key === row.key
    const idle = full || !composer.fits(model)
    const dimmed = idle || row.locked

    const choose = useCallback(
        (event: MouseEvent) => press(row, event.metaKey || event.ctrlKey),
        [press, row],
    )
    const activate = useCallback(() => setActiveKey(row.key), [row.key, setActiveKey])

    const line = (
        <div
            aria-disabled={idle}
            aria-selected={chosen}
            className={ROW_CLASSES}
            data-active={active || undefined}
            id={`${picker.listId}-${row.key}`}
            onClick={choose}
            onPointerMove={activate}
            role="option"
        >
            <ProviderMark className="size-4 text-muted" provider={model.provider} />
            <RowName chosen={chosen} dimmed={dimmed} row={row} />
            {note === null ? null : <span className="sr-only">{note}</span>}
            <PinButton
                active={active}
                model={model}
                onToggle={composer.choices.toggleStar}
                pinned={composer.choices.starred.has(model.id)}
            />
            <span
                className={cn(
                    'shrink-0 text-[13px] text-muted tabular-nums',
                    dimmed && 'opacity-45',
                )}
            >
                {asideOf(row, composer)}
            </span>
        </div>
    )

    return note === null ? line : <Tooltip label={note}>{line}</Tooltip>
}
