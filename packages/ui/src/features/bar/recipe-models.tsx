import { ChevronDown, Search } from 'lucide-react'
import { useState } from 'react'

import { Tabs } from '../../components/ui/tabs'
import { cn } from '../../lib/cn'
import { isMeantEnter } from '../../lib/use-shortcut'
import { listModels, type ListedModel } from '../create/model-list'
import type { Composer } from '../create/use-composer'
import { useKeys } from '../keys/keys-context'
import { ModelRow } from './model-row'
import type { ModelChoice } from './use-model-choice'

const MODES = [
    { value: 'image', label: 'Picture' },
    { value: 'video', label: 'Video' },
] as const

interface FinderProps {
    readonly query: string
    readonly focused: boolean
    readonly onChange: (query: string) => void
    readonly onEnter: () => void
}

function Finder({ focused, onChange, onEnter, query }: FinderProps) {
    return (
        <label className="ms-auto flex h-8.5 w-44 items-center gap-2 rounded-control bg-fill px-2.5">
            <Search aria-hidden className="text-soft" size={15} />
            <input
                aria-label="Find a model"
                // Whoever comes with the keyboard types a name next.
                // oxlint-disable-next-line jsx-a11y/no-autofocus
                autoFocus={focused}
                className="min-w-0 flex-1"
                onChange={({ target }) => onChange(target.value)}
                onKeyDown={(event) => {
                    if (isMeantEnter(event)) {
                        event.preventDefault()
                        onEnter()
                    }
                }}
                placeholder="Find a model"
                spellCheck={false}
                value={query}
            />
        </label>
    )
}

interface RecipeModelsProps {
    readonly composer: Composer
    readonly choice: ModelChoice
    /** Opened by its shortcut, so the search has the focus. */
    readonly isSearching: boolean
}

interface ListProps extends Omit<RecipeModelsProps, 'isSearching'> {
    readonly listed: readonly ListedModel[]
}

function List({ choice: { choose, toggle }, composer, listed }: ListProps) {
    const { comparison, draft, offers, priceOf, source, takesAttached } = composer
    const chosen = new Set(offers.map(({ offer }) => offer.model.id))
    const canCompare = draft.mode === 'image' && source === undefined

    return listed.map((each) => {
        const { model, offer } = each
        const isChosen = chosen.has(model.id)
        const canToggle = canCompare && (isChosen || comparison.canJoin(model))

        return (
            <ModelRow
                fits={takesAttached(model)}
                isChosen={isChosen}
                key={model.id}
                listed={each}
                onChoose={() => choose(each)}
                onToggle={canToggle ? () => toggle(each) : undefined}
                price={priceOf(offer)}
            />
        )
    })
}

/**
 * The list without a search. The older models are behind one row at the end. One that
 * was chosen when the panel opened stands with the others, and stays there.
 */
function Browse({ listed, ...rest }: ListProps) {
    const [chosen] = useState(
        () => new Set(rest.composer.offers.map(({ offer }) => offer.model.id)),
    )
    const [isOpen, setOpen] = useState(false)
    const isFolded = ({ isOlder, model }: ListedModel) => isOlder && !chosen.has(model.id)
    const older = listed.filter((each) => isFolded(each))

    return (
        <>
            <List {...rest} listed={listed.filter((each) => !isFolded(each))} />
            {older.length === 0 ? null : (
                <button
                    aria-expanded={isOpen}
                    className="flex h-10.5 w-full items-center justify-between rounded-tile px-2.5 pe-3.25 text-soft hover:bg-fill hover:text-ink focus-visible:bg-fill focus-visible:outline-none"
                    data-row
                    onClick={() => setOpen(!isOpen)}
                    type="button"
                >
                    {older.length} older {older.length === 1 ? 'model' : 'models'}
                    <ChevronDown
                        aria-hidden
                        className={cn(
                            'transition-[rotate] duration-300 ease-settle',
                            isOpen && 'rotate-180',
                        )}
                        size={16}
                    />
                </button>
            )}
            {isOpen ? <List {...rest} listed={older} /> : null}
        </>
    )
}

/** What makes it. The plus sends the same words to another model as well. */
export function RecipeModels({ choice, composer, isSearching }: RecipeModelsProps) {
    const { choices, draft, takesAttached } = composer
    const { mode } = draft
    const { connectedProviders: connected } = useKeys()
    const [query, setQuery] = useState('')
    const listed = listModels({ mode, query, recent: choices.recent, connected })
    const first = listed.find(({ model }) => takesAttached(model))

    return (
        <>
            <div className="flex items-center gap-2 pb-2">
                <Tabs
                    label="What to make"
                    onChange={(next) => draft.change({ mode: next })}
                    tabs={MODES}
                    value={mode}
                />
                <Finder
                    focused={isSearching}
                    onChange={setQuery}
                    onEnter={() => first && choice.choose(first)}
                    query={query}
                />
            </div>
            <div className="max-h-84 min-h-21 scroll-column">
                {listed.length === 0 ? (
                    <p className="p-2.5 text-soft">No model with that name.</p>
                ) : null}
                {query.trim() === '' ? (
                    <Browse choice={choice} composer={composer} key={mode} listed={listed} />
                ) : (
                    <List choice={choice} composer={composer} listed={listed} />
                )}
            </div>
        </>
    )
}
