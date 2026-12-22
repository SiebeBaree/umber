import { useCallback, useId, useMemo, useState, type ChangeEvent, type KeyboardEvent } from 'react'

import { useKeys } from '../../keys/keys-context'
import type { Model } from '../catalog'
import { MOST_COMPARED } from '../comparison'
import type { Composer } from '../use-composer'
import { pickerGroups, type PickerRow } from './groups'

export interface PickerProps {
    readonly composer: Composer
    /** Asks for a key that runs this model, for a row that none of the keys runs. */
    readonly onLocked: (model: Model) => void
    /** One model has been chosen, so there is nothing left to do here. */
    readonly onDone: () => void
}

/** What the list holds for the words in the search field. */
function useRows({ choices, mode }: Composer) {
    const { recent, starred } = choices
    const { connectedProviders } = useKeys()
    const [query, setQuery] = useState('')

    const groups = useMemo(
        () => pickerGroups({ mode, query, connected: connectedProviders, starred, recent }),
        [connectedProviders, mode, query, recent, starred],
    )
    const rows = useMemo(() => groups.flatMap((group) => group.rows), [groups])

    return { query, setQuery, groups, rows }
}

/**
 * The row the arrow keys are on. It starts on the selected model, or on the
 * first hit of a search. The list scrolls along with the arrows only: moving
 * it under a pointer would put another row there.
 */
function useActiveRow(listId: string, rows: readonly PickerRow[], home: PickerRow | undefined) {
    const [activeKey, setActiveKey] = useState<string | null>(null)
    const active = rows.find(({ key }) => key === activeKey) ?? home ?? rows[0]

    const step = useCallback(
        (by: 1 | -1) => {
            const from = active === undefined ? -1 : rows.indexOf(active)
            const next = rows[(from + by + rows.length) % rows.length]

            if (next !== undefined) {
                setActiveKey(next.key)
                document
                    .querySelector(`#${CSS.escape(`${listId}-${next.key}`)}`)
                    ?.scrollIntoView({ block: 'nearest' })
            }
        },
        [active, listId, rows],
    )

    return { active, setActiveKey, step }
}

/** What pressing a row does: choose it, or add and remove it while comparing. */
function usePress({ composer, onDone, onLocked }: PickerProps) {
    const { choices, comparison, mode } = composer
    const [comparing, setComparing] = useState(comparison.others.length > 0)
    const { fits } = comparing ? comparison : composer

    const press = useCallback(
        ({ locked, model }: PickerRow, adding: boolean) => {
            const together = mode === 'image' && (comparing || adding)

            if (together) {
                // Also for one that cannot take part: its row then says why.
                setComparing(true)
            }

            if (!(together ? comparison : composer).fits(model)) {
                return
            }

            if (together) {
                comparison.toggle(model.id)
            } else if (locked) {
                onLocked(model)
            } else {
                comparison.clear()
                choices.update({ modelId: model.id })
                onDone()
            }
        },
        [choices, comparing, comparison, composer, mode, onDone, onLocked],
    )

    const toggleComparing = useCallback(() => {
        setComparing(!comparing)

        if (comparing) {
            comparison.clear()
        }
    }, [comparing, comparison])

    return { comparing, fits, press, toggleComparing }
}

/** Everything behind the picker's panel: what it lists, where the arrows are, what a press does. */
export function usePicker(props: PickerProps) {
    const listId = useId()
    const { groups, query, rows, setQuery } = useRows(props.composer)
    const selected = props.composer.choices.model.id
    const home = query === '' ? rows.find(({ model }) => model.id === selected) : undefined
    const { active, setActiveKey, step } = useActiveRow(listId, rows, home)
    const { comparing, fits, press, toggleComparing } = usePress(props)

    const search = useCallback(
        (event: ChangeEvent<HTMLInputElement>) => {
            setQuery(event.target.value)
            setActiveKey(null)
        },
        [setActiveKey, setQuery],
    )

    const onKeyDown = useCallback(
        (event: KeyboardEvent) => {
            const enter = event.key === 'Enter' && !event.nativeEvent.isComposing

            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault()
                step(event.key === 'ArrowDown' ? 1 : -1)
            } else if (enter && active !== undefined) {
                event.preventDefault()
                // With Cmd held this would go on to the composer and send.
                event.stopPropagation()
                press(active, event.metaKey || event.ctrlKey)
            }
        },
        [active, press, step],
    )

    return {
        listId,
        groups,
        query,
        search,
        active,
        setActiveKey,
        onKeyDown,
        press,
        comparing,
        /** Whether a model can be chosen with the pictures there are, or added while comparing. */
        fits,
        /** Nothing more can be added until something is taken out. */
        full: comparing && props.composer.offers.length >= MOST_COMPARED,
        toggleComparing,
    }
}

export type Picker = ReturnType<typeof usePicker>
