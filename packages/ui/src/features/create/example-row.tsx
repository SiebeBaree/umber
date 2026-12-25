import { useCallback, useMemo } from 'react'

import { Tooltip } from '../../components/ui/tooltip'
import { useKeys } from '../keys/keys-context'
import { bestOffer, PICKS } from './catalog'
import { useDraft } from './draft-context'
import { EXAMPLES, type Example } from './examples/pictures'
import { estimateCost, formatCost } from './pricing'
import { defaultModeSettings, modelFor, reconcileToModel } from './settings/reconcile'

interface ExampleButtonProps {
    readonly example: Example
    readonly pick: string
}

/** A picture that puts its prompt in the composer, on a model that can run it. */
function ExampleButton({ example, pick }: ExampleButtonProps) {
    const { connectedProviders } = useKeys()
    const { load } = useDraft()

    const { cost, name, settings } = useMemo(() => {
        const { model } = bestOffer(modelFor('image', pick, connectedProviders), connectedProviders)
        const wanted = reconcileToModel(
            { ...defaultModeSettings('image'), aspectRatio: '1:1' },
            model,
        )

        return { name: model.name, cost: estimateCost(model, wanted), settings: wanted }
    }, [connectedProviders, pick])

    const use = useCallback(() => {
        load({ mode: 'image', prompt: example.prompt, settings })
    }, [example.prompt, load, settings])

    return (
        <Tooltip label={`${name}, ${formatCost(cost)}`}>
            <button
                aria-label={example.prompt}
                className="size-20 cursor-pointer overflow-hidden rounded-2xl shadow-[0_8px_20px_-10px_var(--umber-glass-shadow)] transition-transform duration-200 ease-out outline-none hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                onClick={use}
                type="button"
            >
                <img
                    alt=""
                    className="size-full object-cover"
                    draggable={false}
                    src={example.picture}
                />
            </button>
        </Tooltip>
    )
}

/** Something to start from while nothing has been made yet. Gone after the first creation. */
export function Examples() {
    return (
        <div className="flex justify-center gap-3">
            {PICKS.image.ids.slice(0, EXAMPLES.length).map((pick, index) => {
                const example = EXAMPLES[index]

                return example === undefined ? null : (
                    <ExampleButton example={example} key={pick} pick={pick} />
                )
            })}
        </div>
    )
}
