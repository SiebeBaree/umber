import { Search } from 'lucide-react'
import { useState } from 'react'

import { Tabs } from '../../components/ui/tabs'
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
    readonly onChange: (query: string) => void
    readonly onEnter: () => void
}

function Finder({ onChange, onEnter, query }: FinderProps) {
    return (
        <label className="ms-auto flex h-8.5 w-44 items-center gap-2 rounded-control bg-fill px-2.5">
            <Search aria-hidden className="text-soft" size={15} />
            <input
                aria-label="Find a model"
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
}

interface ListProps extends RecipeModelsProps {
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

/** What makes it. The plus sends the same words to another model as well. */
export function RecipeModels({ choice, composer }: RecipeModelsProps) {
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
                    onChange={setQuery}
                    onEnter={() => first && choice.choose(first)}
                    query={query}
                />
            </div>
            <div className="max-h-84 min-h-21 scroll-column">
                {listed.length === 0 ? (
                    <p className="p-2.5 text-soft">No model with that name.</p>
                ) : (
                    <List choice={choice} composer={composer} listed={listed} />
                )}
            </div>
        </>
    )
}
