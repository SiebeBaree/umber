import type { Dispatch } from '../apps/desktop/src/main/mcp/make'
import {
    AgentError,
    type McpAction,
    type McpCalls,
    type MediaKind,
} from '../packages/ui/src/features/mcp/contract'

export interface FakeRendererOptions {
    /** Kinds whose generation stays running until `release`. */
    readonly blocked?: readonly MediaKind[]
    readonly cost?: number | null
    /** `refused` and `late` are answers from the provider, before and after it accepted the run. `lost` is a window that went away. */
    readonly failure?: 'refused' | 'late' | 'lost'
    /** The one model that fails. Without it every model does. */
    readonly failing?: string
    readonly connected?: boolean
}

const file = {
    id: 'saved',
    fileName: 'umber-saved.png',
    mediaType: 'image/png',
    bytes: new Uint8Array([1, 2, 3]),
}

/** Stands in for the renderer behind the shell's MCP tools, and records what it was asked. */
export function fakeRenderer({
    blocked = [],
    connected = true,
    cost = 0.1,
    failing,
    failure,
}: FakeRendererOptions = {}) {
    const requests: Array<{ readonly action: McpAction; readonly input: unknown }> = []
    const releases: Array<() => void> = []
    const gate = new Promise<void>((resolve) => {
        releases.push(resolve)
    })
    const price = {
        currency: 'USD',
        estimatedCost: cost,
        estimatedTotalCost: cost,
        note: 'Estimate',
    } as const
    const answers: {
        readonly [Action in McpAction]: (
            input: McpCalls[Action]['input'],
        ) => Promise<McpCalls[Action]['output']>
    } = {
        models: (kind) =>
            Promise.resolve({ connected: [{ id: `${kind}-model` }], notConnected: [] }),
        estimate: ({ model }) =>
            Promise.resolve({ ...price, connected, modelName: `Model ${model}`, settings: {} }),
        generate: async ({ kind, model }) => {
            if (blocked.includes(kind)) await gate
            if (failing === undefined || failing === model) {
                if (failure === 'refused') throw new AgentError('The provider said no.')
                if (failure === 'late') throw new AgentError('The run failed.', 'maybe')
                if (failure === 'lost') throw new Error('The Umber renderer disconnected')
            }
            return { ...price, chargedCost: null, details: { model }, outputs: [file] }
        },
        creation: () => Promise.resolve({ details: { prompt: 'A vase' }, file }),
    }
    const dispatch: Dispatch = (action, input) => {
        requests.push({ action, input })
        return answers[action](input)
    }
    return {
        dispatch,
        requests,
        generated: () => requests.filter(({ action }) => action === 'generate').length,
        release: () => releases.forEach((release) => release()),
    }
}

export type FakeRenderer = ReturnType<typeof fakeRenderer>
