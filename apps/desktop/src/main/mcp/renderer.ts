import { randomUUID } from 'node:crypto'

import { AgentError, type McpAction, type McpCalls, type McpReply } from '@umber/ui/mcp'
import type { WebContents } from 'electron'

import { MCP_CHANNELS } from '../../shared/mcp'

/** More than every queue together can have running: three image comparisons and three videos. */
const MAX_PENDING = 32

/** Event-driven RPC to the already running renderer, with no polling when idle. */
export class McpRenderer {
    private target: WebContents | undefined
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
        target.once('destroyed', () => {
            if (this.target === target) this.disconnect()
        })
        target.once('render-process-gone', () => {
            if (this.target === target) this.disconnect()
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

    dispatch = <Action extends McpAction>(
        action: Action,
        input: McpCalls[Action]['input'],
    ): Promise<McpCalls[Action]['output']> => {
        const target = this.target
        if (target === undefined || target.isDestroyed())
            return Promise.reject(new AgentError('Open the Umber window and try again.'))
        if (this.pending.size >= MAX_PENDING)
            return Promise.reject(
                new AgentError('Umber is handling too many requests. Try again in a moment.'),
            )
        return new Promise((resolve, reject) => {
            const id = randomUUID()
            const timer = setTimeout(
                () => {
                    this.pending.delete(id)
                    if (this.pending.size === 0 && !target.isDestroyed())
                        target.setBackgroundThrottling(true)
                    reject(new Error('The Umber renderer did not respond'))
                },
                action === 'generate' ? 30 * 60_000 : 30_000,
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
