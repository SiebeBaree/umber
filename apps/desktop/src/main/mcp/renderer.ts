import { randomUUID } from 'node:crypto'

import { AgentError, type McpAction, type McpCalls, type McpReply } from '@umber/ui/mcp'
import type { WebContents } from 'electron'

import { MCP_CHANNELS } from '../../shared/mcp'

/** More than every queue together can have running: three image comparisons and three videos. */
const MAX_PENDING = 32
/** Looking something up in the window. */
const LOOKUP_TIMEOUT = 30_000
/**
 * Only for a window that hangs. A provider may render for half an hour, counted
 * in questions and not by the clock, and then the clip still has to download. An
 * agent that is told too early that its clip failed pays for it again.
 */
const GENERATE_TIMEOUT = 60 * 60_000

/** Event-driven RPC to the already running renderer, with no polling when idle. */
export class McpRenderer {
    private target: WebContents | undefined
    /** Settles once a page that crashed is back, or has had long enough to be. */
    private returning: Promise<void> | undefined
    private back: (() => void) | undefined
    private readonly pending = new Map<
        string,
        {
            settle: (reply: McpReply) => void
            reject: (error: Error) => void
            timer: ReturnType<typeof setTimeout>
        }
    >()

    ready(target: WebContents): void {
        if (this.target === target) return
        this.disconnect()
        this.target = target
        this.back?.()
        // Not when the window closes. That is Umber quitting, and failing the running
        // jobs then would start the next ones in the queue.
        target.once('render-process-gone', () => {
            if (this.target !== target) return
            // The window loads the page again. What is still in the queue waits for it.
            this.returning = new Promise((resolve) => {
                this.back = resolve
                setTimeout(resolve, LOOKUP_TIMEOUT)
            })
            this.disconnect()
        })
    }

    disconnect(): void {
        if (this.target !== undefined && !this.target.isDestroyed())
            this.target.setBackgroundThrottling(true)
        this.target = undefined
        for (const entry of this.pending.values()) {
            clearTimeout(entry.timer)
            entry.reject(new Error('The Umber renderer disconnected'))
        }
        this.pending.clear()
    }

    respond(id: string, reply: McpReply, sender: WebContents): void {
        if (sender !== this.target) return
        const pending = this.pending.get(id)
        if (pending === undefined) return
        clearTimeout(pending.timer)
        this.pending.delete(id)
        pending.settle(reply)
        if (this.pending.size === 0) this.target?.setBackgroundThrottling(true)
    }

    dispatch = async <Action extends McpAction>(
        action: Action,
        input: McpCalls[Action]['input'],
    ): Promise<McpCalls[Action]['output']> => {
        if (this.target === undefined) await this.returning
        const target = this.target
        if (target === undefined || target.isDestroyed())
            throw new AgentError('Open the Umber window and try again.')
        if (this.pending.size >= MAX_PENDING)
            throw new AgentError('Umber is handling too many requests. Try again in a moment.')
        return new Promise((resolve, reject) => {
            const id = randomUUID()
            const timer = setTimeout(
                () => {
                    this.pending.delete(id)
                    if (this.pending.size === 0 && !target.isDestroyed())
                        target.setBackgroundThrottling(true)
                    reject(new Error('The Umber renderer did not respond'))
                },
                action === 'generate' ? GENERATE_TIMEOUT : LOOKUP_TIMEOUT,
            )
            const settle = (reply: McpReply) => {
                // The id ties this reply to `action`, which IPC cannot express in types.
                if (reply.ok) resolve(reply.value as McpCalls[Action]['output'])
                else if (reply.message === null) reject(new Error('The Umber renderer failed'))
                else reject(new AgentError(reply.message, reply.charged))
            }
            this.pending.set(id, { settle, reject, timer })
            target.setBackgroundThrottling(false)
            target.send(MCP_CHANNELS.request, { id, action, input })
        })
    }
}
