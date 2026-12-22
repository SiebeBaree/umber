import type { Dispatch } from '../apps/desktop/src/main/mcp/jobs'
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
    /** `refused` is an answer from the provider, `lost` is a window that went away. */
    readonly failure?: 'refused' | 'lost'
}

/** Stands in for the renderer behind the shell's MCP tools, and records what it was asked. */
export function fakeRenderer({ blocked = [], cost = 0.1, failure }: FakeRendererOptions = {}) {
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
    const file = {
        id: 'saved',
        fileName: 'umber-saved.png',
        mediaType: 'image/png',
        bytes: new Uint8Array([1, 2, 3]),
    }
    const answers: {
        readonly [Action in McpAction]: (
            input: McpCalls[Action]['input'],
        ) => Promise<McpCalls[Action]['output']>
    } = {
        models: (kind) =>
            Promise.resolve({ connected: [{ id: `${kind}-model` }], notConnected: [] }),
        estimate: () => Promise.resolve({ ...price, settings: {} }),
        generate: async ({ kind }) => {
            if (failure === 'refused') throw new AgentError('The provider said no.')
            if (failure === 'lost') throw new Error('The Umber renderer disconnected')
            if (blocked.includes(kind)) await gate
            return { ...price, details: { modelId: 'test' }, outputs: [file] }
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
