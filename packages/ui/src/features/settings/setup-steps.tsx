import { ArrowUpRight } from 'lucide-react'

import { Tooltip } from '../../components/ui/tooltip'
import type { KeyProvider, SetupStep } from './key-providers'

const STEP_CLASSES =
    'tint-control -mx-2.5 flex h-9 items-center gap-3 rounded-xl px-2.5 text-sm outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent'

/** One thing to do at the company's site. What it is for is in the tooltip. */
function SetupStepRow({ index, step }: { readonly index: number; readonly step: SetupStep }) {
    const line = (
        <>
            <span aria-hidden className="w-3 text-muted tabular-nums">
                {index + 1}
            </span>
            <span className="flex-1">{step.title}</span>
        </>
    )

    return (
        <li>
            <Tooltip label={step.detail}>
                {step.url === undefined ? (
                    <p className={STEP_CLASSES}>
                        {line}
                        <span className="sr-only">{step.detail}</span>
                    </p>
                ) : (
                    <a className={STEP_CLASSES} href={step.url} rel="noreferrer" target="_blank">
                        {line}
                        <ArrowUpRight aria-hidden className="size-4 text-muted" />
                    </a>
                )}
            </Tooltip>
        </li>
    )
}

/** The single step for a company without a list of its own. */
function stepsOf({ console, setup }: KeyProvider): readonly SetupStep[] {
    return (
        setup ?? [
            { title: 'Create an API key', detail: `Opens ${console.label}.`, url: console.url },
        ]
    )
}

/** What to do at the company's site before there is a key to paste. */
export function SetupSteps({ provider }: { readonly provider: KeyProvider }) {
    return (
        <ol>
            {stepsOf(provider).map((step, index) => (
                <SetupStepRow index={index} key={step.title} step={step} />
            ))}
        </ol>
    )
}
