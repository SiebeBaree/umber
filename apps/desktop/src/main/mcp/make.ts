import {
    AgentError,
    type GenerationRequest,
    type McpAction,
    type McpCalls,
    type MediaFile,
} from '@umber/ui/mcp'

import type { CreationFiles } from './files'

/** Runs one call in the renderer. Rejects with an `AgentError` when Umber refuses it. */
export type Dispatch = <Action extends McpAction>(
    action: Action,
    input: McpCalls[Action]['input'],
) => Promise<McpCalls[Action]['output']>

/** What the agent reads once a job, or one model of a comparison, has settled. */
export interface Outcome {
    readonly status: 'succeeded' | 'failed'
    readonly [detail: string]: unknown
}

/** A finished job, with what counts against the spending limits. */
export interface Made {
    readonly outcome: Outcome
    readonly spent: number
}

export interface PricedRequest {
    readonly request: GenerationRequest
    readonly cost: number | null
}

export interface MakeOptions {
    readonly dispatch: Dispatch
    readonly files: CreationFiles
    readonly saveTo: string | undefined
}

export const LOST =
    'Umber lost track of this generation, and the provider may have charged for it. Look in the Umber gallery before generating again.'

async function save(
    outputs: readonly MediaFile[],
    { files, saveTo }: MakeOptions,
    kind: GenerationRequest['kind'],
) {
    if (saveTo === undefined) return await Promise.all(outputs.map((file) => files.save(file)))
    const saved: Awaited<ReturnType<CreationFiles['deliver']>>[] = []
    for (const file of outputs) {
        // One after the other, so the first image gets the plain name and the next ones a number.
        // oxlint-disable-next-line eslint/no-await-in-loop
        saved.push(await files.deliver(file, { saveTo, kind }))
    }
    return saved
}

/** One provider run. Never rejects: whatever went wrong is in the outcome. */
async function makeOne({ cost, request }: PricedRequest, options: MakeOptions): Promise<Made> {
    // Anything but a refusal may still have been charged, so it counts the estimate.
    let spent = cost ?? 0
    try {
        const { details, outputs, ...costs } = await options.dispatch('generate', request)
        spent = costs.chargedCost ?? costs.estimatedTotalCost ?? 0
        const saved = await save(outputs, options, request.kind)
        return { outcome: { status: 'succeeded', ...details, ...costs, outputs: saved }, spent }
    } catch (error: unknown) {
        if (!(error instanceof AgentError))
            return { outcome: { status: 'failed', error: LOST }, spent }
        const charged = error.charged === 'maybe'
        return {
            outcome: { status: 'failed', error: error.message, mayBeCharged: charged },
            spent: charged ? spent : 0,
        }
    }
}

/** Runs a job's requests side by side. A comparison succeeds when one of its models did. */
export async function make(parts: readonly PricedRequest[], options: MakeOptions): Promise<Made> {
    const made = await Promise.all(
        parts.map(async (part) => ({
            modelId: part.request.model,
            ...(await makeOne(part, options)),
        })),
    )
    const [only, ...others] = made
    if (only !== undefined && others.length === 0) return only
    return {
        outcome: {
            status: made.some(({ outcome }) => outcome.status === 'succeeded')
                ? 'succeeded'
                : 'failed',
            results: made.map(({ modelId, outcome }) => ({ modelId, ...outcome })),
        },
        spent: made.reduce((sum, { spent }) => sum + spent, 0),
    }
}
