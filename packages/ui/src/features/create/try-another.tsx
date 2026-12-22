import { useCallback, useMemo } from 'react'

import { Tooltip } from '../../components/ui/tooltip'
import { useCreationCount } from '../gallery/gallery-context'
import { useGeneration, type GenerationJob, type StartInput } from '../generate/generation-context'
import { useKeys } from '../keys/keys-context'
import { findModel, isImageModel, offerFor, PICKS, type ImageModel } from './catalog'
import { estimateCost, formatCost } from './pricing'
import { comparedSettings } from './run-inputs'

/** The same request on the next pick these keys can run and that reads the same pictures. */
function useNextRun(sent: StartInput) {
    const { connectedProviders } = useKeys()

    return useMemo(() => {
        const { references } = sent
        const takesThem = ({ references: { max, types } }: ImageModel) =>
            references.length <= max && references.every(({ type }) => types.includes(type))

        for (const id of PICKS.image.ids) {
            const pick = id === sent.model.id ? undefined : findModel('image', id)
            const offer = pick && offerFor(pick, connectedProviders)

            if (offer !== undefined && isImageModel(offer.model) && takesThem(offer.model)) {
                const settings = comparedSettings(sent.settings, offer.model)

                return {
                    cost: estimateCost(offer.model, settings, references.length),
                    input: {
                        ...offer,
                        prompt: sent.prompt,
                        references,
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

/** A run that landed and what it was sent with. The job itself does not keep the pictures. */
export interface MadeRun {
    readonly jobId: string
    readonly input: StartInput
}

interface TryAnotherHintProps {
    readonly jobs: readonly GenerationJob[]
    readonly made: MadeRun | null
}

/**
 * Under the very first picture, and never again: the one moment nobody knows
 * yet that the same prompt can go to any model. It is the first picture as long
 * as the app holds nothing but what the run on the stage made.
 */
export function TryAnotherHint({ jobs, made }: TryAnotherHintProps) {
    const count = useCreationCount()
    const [job, ...others] = jobs
    const first =
        job?.status === 'done' &&
        job.kind === 'image' &&
        others.length === 0 &&
        job.outputs.length === count

    return first && made?.jobId === job.id ? <TryAnother sent={made.input} /> : null
}
