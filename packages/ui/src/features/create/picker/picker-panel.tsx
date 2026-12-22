/* eslint-disable jsx-a11y/prefer-tag-over-role -- a native select cannot hold a
   search field, prices and pins, so this is the combobox pattern spelled out:
   focus stays in the field and the list says which row is active. */
import type { Composer } from '../use-composer'
import { ModelRow } from './model-row'
import { usePicker, type Picker, type PickerProps } from './use-picker'

function ModelList({ composer, picker }: { readonly composer: Composer; readonly picker: Picker }) {
    return (
        <div
            aria-label="Models"
            aria-multiselectable={picker.comparing}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5"
            id={picker.listId}
            role="listbox"
        >
            {picker.groups.map((group) => (
                <div aria-label={group.title} key={group.title ?? 'found'} role="group">
                    {group.title === undefined ? null : (
                        <p aria-hidden className="px-3 pt-2.5 pb-1 text-[12px] text-muted">
                            {group.title}
                        </p>
                    )}
                    {group.rows.map((row) => (
                        <ModelRow composer={composer} key={row.key} picker={picker} row={row} />
                    ))}
                </div>
            ))}

            {picker.groups.length === 0 ? (
                <p className="px-3 py-2.5 text-sm text-muted">No model by that name</p>
            ) : null}
        </div>
    )
}

/** The search field, the list under it, and the way into comparing. */
export function PickerPanel(props: PickerProps) {
    const picker = usePicker(props)
    const { active, listId } = picker

    return (
        <>
            <input
                aria-activedescendant={active === undefined ? undefined : `${listId}-${active.key}`}
                aria-controls={listId}
                aria-expanded
                aria-label="Search models"
                autoComplete="off"
                className="h-11 shrink-0 border-b border-ink/[0.07] bg-transparent px-4.5 text-sm outline-none placeholder:text-muted"
                onChange={picker.search}
                onKeyDown={picker.onKeyDown}
                placeholder="Search"
                role="combobox"
                spellCheck={false}
                value={picker.query}
            />

            <ModelList composer={props.composer} picker={picker} />

            {props.composer.mode === 'image' ? (
                <div className="shrink-0 border-t border-ink/[0.07] p-1.5">
                    <button
                        className="tint-control h-9 w-full cursor-pointer rounded-xl px-3 text-start text-[13px] text-muted outline-none hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
                        onClick={picker.toggleComparing}
                        type="button"
                    >
                        {picker.comparing ? 'Use one model' : 'Compare models'}
                    </button>
                </div>
            ) : null}
        </>
    )
}
