import { useCallback, useMemo, type FormEvent, type MouseEvent, type ReactNode } from 'react'

import { Button } from '../../components/ui/button'
import { Tooltip } from '../../components/ui/tooltip'
import { bestOffer, PROVIDERS, type ImageModel } from '../create/catalog'
import { formatCost } from '../create/pricing'
import { useKeys } from '../keys/keys-context'
import { useKeyGate } from './connect-key'
import { estimateShots } from './template-model'
import type { ShotCard } from './template-set'

/** The one thing a template's bar does when you press its button. */
export interface BarStep {
    readonly label: string
    readonly run: () => void
    readonly disabled?: boolean
    /** Set when pressing it makes pictures, so it needs a key first. */
    readonly paid?: boolean
    /** What to show the price of: these pictures, each with this many references. */
    readonly price?: {
        readonly cards: readonly Pick<ShotCard, 'ratio'>[]
        readonly references: number
    }
}

function Price({
    model,
    price,
}: {
    readonly model: ImageModel
    readonly price: NonNullable<BarStep['price']>
}) {
    const { connectedProviders } = useKeys()
    const offer = useMemo(() => bestOffer(model, connectedProviders), [connectedProviders, model])

    return (
        <Tooltip label={`What ${PROVIDERS[offer.via].name} asks for this on ${model.name}.`}>
            <span className="cursor-default text-[13px] font-medium text-muted tabular-nums">
                {formatCost(estimateShots(offer, price.cards, price.references))}
            </span>
        </Tooltip>
    )
}

export interface TemplateBarProps {
    readonly model: ImageModel
    /** Null while there is nothing to press, which leaves the button out. */
    readonly step: BarStep | null
    readonly children: ReactNode
}

/** The second click of a double click would press the next step, and that one may cost money. */
function onlyOnce(event: MouseEvent) {
    if (event.detail > 1) {
        event.preventDefault()
    }
}

/** The glass bar of every template: what goes in, then the price and the one button. */
export function TemplateBar({ children, model, step }: TemplateBarProps) {
    const { ready } = useKeys()
    const { dialog, withKey } = useKeyGate(model)

    // A form, so Enter in a bar's text field presses the button.
    const submit = useCallback(
        (event: FormEvent<HTMLFormElement>) => {
            event.preventDefault()

            if (step?.paid === true) {
                withKey(step.run)
            } else {
                step?.run()
            }
        },
        [step, withKey],
    )

    return (
        <>
            <form
                className="glass flex w-full flex-wrap items-center gap-2 rounded-[1.75rem] p-3"
                onSubmit={submit}
            >
                {children}

                {step === null ? null : (
                    <div className="ms-auto flex items-center gap-2.5">
                        {step.price === undefined ? null : (
                            <Price model={model} price={step.price} />
                        )}
                        <Button
                            disabled={step.disabled === true || (step.paid === true && !ready)}
                            onClick={onlyOnce}
                            type="submit"
                        >
                            {step.label}
                        </Button>
                    </div>
                )}
            </form>
            {/* Beside the form, not in it: a dialog's own form would submit this one too. */}
            {dialog}
        </>
    )
}
