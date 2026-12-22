// @vitest-environment node
import type { WebContents } from 'electron'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { McpRenderer } from '../apps/desktop/src/main/mcp/renderer'
import type { McpCalls } from '../packages/ui/src/features/mcp/contract'

/** The window, as far as the shell's calls into it go. */
function fakeWindow() {
    const send = vi.fn<(channel: string, request: { readonly id: string }) => void>()
    const target = {
        send,
        once: () => {},
        isDestroyed: () => false,
        setBackgroundThrottling: () => {},
    } as unknown as WebContents

    return { send, target }
}

const CLIP: McpCalls['generate']['output'] = {
    currency: 'USD',
    estimatedCost: 1,
    estimatedTotalCost: 1,
    note: 'Estimate',
    chargedCost: null,
    details: {},
    outputs: [],
}

beforeEach(() => {
    vi.useFakeTimers()
})

afterEach(() => {
    vi.useRealTimers()
})

test('a clip that takes all the time its provider gets still reaches the agent', async () => {
    const { send, target } = fakeWindow()
    const renderer = new McpRenderer()
    renderer.ready(target)
    const made = renderer.dispatch('generate', {
        kind: 'video',
        model: 'seedance-2-6',
        prompt: 'A vase turning slowly',
        references: [],
    })
    const settled = expect(made).resolves.toEqual(CLIP)

    // Half an hour of asking, a few minutes of slow answers and then the download.
    await vi.advanceTimersByTimeAsync(40 * 60_000)
    renderer.respond(send.mock.calls[0]?.[1].id ?? '', { ok: true, value: CLIP }, target)
    await settled
})
