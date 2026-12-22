import { useCallback, useMemo } from 'react'

import { Tooltip } from '../../components/ui/tooltip'
import { useCreationCount } from '../gallery/gallery-context'
import { useGeneration, type GenerationJob, type StartInput } from '../generate/generation-context'
import { useKeys } from '../keys/keys-context'
import { findModel, isImageModel, offerFor, PICKS } from './catalog'
import { estimateCost, formatCost } from './pricing'
import { comparedSettings } from './run-inputs'
import { takesPicture } from './source'

/** The same request on the next pick these keys can run. */
function useNextRun(sent: StartInput) {
    const { connectedProviders } = useKeys()

    return useMemo(() => {
        const pictures = sent.references.length

        for (const id of PICKS.image.ids) {
            const pick = id === sent.model.id ? undefined : findModel('image', id)
            const offer = pick && offerFor(pick, connectedProviders)

            if (offer === undefined || (pictures > 0 && !takesPicture(offer.model))) {
                continue
            }

            const { model } = offer

            if (isImageModel(model)) {
                const settings = comparedSettings(sent.settings, model)

                return {
                    cost: estimateCost(model, settings, pictures),
                    input: {
                        ...offer,
                        prompt: sent.prompt,
                        references: sent.references,
                        settings,
                    } satisfies StartInput,
                }
            }
        }

        return null
    }, [connectedProviders, sent])
}

function TryAnother({ sent }: { readonly sent: StartInput }) {
    const { start } = useGeneration()
    const next = useNextRun(sent)

    const run = useCallback(() => {
        if (next !== null) {
            void start(next.input)
        }
    }, [next, start])

    if (next === null) {
        return null
    }

    const { cost, input } = next

    return (
        <Tooltip label={input.model.name}>
            <button
                className="mt-2 cursor-pointer rounded text-[13px] font-medium text-muted outline-none hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                onClick={run}
                type="button"
            >
                Try it on another model{cost === null ? '' : `, ${formatCost(cost)}`}
            </button>
        </Tooltip>
    )
}

export interface TryAnotherHintProps {
    readonly jobs: readonly GenerationJob[]
    /** What the last send asked for. */
    readonly sent: StartInput | null
}

/**
 * Under the very first picture, and never again: the one moment nobody knows
 * yet that the same prompt can go to any model. It is the first picture as long
 * as the app holds nothing but what the run on the stage made.
 */
export function TryAnotherHint({ jobs, sent }: TryAnotherHintProps) {
    const count = useCreationCount()
    const [job, ...others] = jobs
    const first =
        job?.status === 'done' &&
        job.kind === 'image' &&
        others.length === 0 &&
        job.outputs.length === count

    return first && sent !== null ? <TryAnother sent={sent} /> : null
}
