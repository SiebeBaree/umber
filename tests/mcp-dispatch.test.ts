// @vitest-environment node
import type { WebContents } from 'electron'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { McpRenderer } from '../apps/desktop/src/main/mcp/renderer'
import type { McpCalls } from '../packages/ui/src/features/mcp/contract'

/** The window, as far as the shell's calls into it go. */
function fakeWindow() {
    const send = vi.fn<(channel: string, request: { readonly id: string }) => void>()
    const events = new EventTarget()
    const target = {
        send,
        once: (name: string, heard: () => void) =>
            events.addEventListener(name, heard, { once: true }),
        isDestroyed: () => false,
        setBackgroundThrottling: () => {},
    } as unknown as WebContents

    return { send, target, crash: () => events.dispatchEvent(new Event('render-process-gone')) }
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

test('a request waits for a page that crashed and is loading again, but not for good', async () => {
    const { crash, send, target } = fakeWindow()
    const models = { connected: [], notConnected: [] }
    const renderer = new McpRenderer()
    renderer.ready(target)
    crash()
    const waited = renderer.dispatch('models', 'image')
    await vi.advanceTimersByTimeAsync(500)
    expect(send).not.toHaveBeenCalled()
    renderer.ready(target)
    await vi.advanceTimersByTimeAsync(0)
    renderer.respond(send.mock.calls[0]?.[1].id ?? '', { ok: true, value: models }, target)
    await expect(waited).resolves.toEqual(models)

    crash()
    const refused = expect(renderer.dispatch('models', 'image')).rejects.toThrow(
        'Open the Umber window',
    )
    await vi.advanceTimersByTimeAsync(60_000)
    await refused
})
