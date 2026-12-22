import { createServer, type IncomingMessage, type Server } from 'node:http'

import { toNodeHandler } from '@modelcontextprotocol/node'
import { createMcpHandler } from '@modelcontextprotocol/server'
import type { AnsweredQuestion, SpendAnswer, SpendQuestion } from '@umber/ui/mcp'

import { GenerationJobs, type JobsOptions } from './jobs'
import { createTools, type ToolsOptions } from './tools'

const PATH = '/mcp'

export interface McpListenerOptions
    extends Omit<ToolsOptions, 'jobs'>, Pick<JobsOptions, 'updated'> {
    readonly port: number
}

/**
 * Web pages can reach loopback too. They always send an Origin, and a rebound
 * domain shows up in Host, so both are refused before MCP sees the request.
 */
function fromLocalProgram(request: IncomingMessage, port: number): boolean {
    return request.headers.host === `127.0.0.1:${port}` && request.headers.origin === undefined
}

/** MCP over a loopback port, inside Electron's existing main process. */
export class McpListener {
    private running: { readonly port: number; readonly close: () => Promise<void> } | undefined
    private readonly jobs: GenerationJobs

    constructor(private readonly options: McpListenerOptions) {
        this.jobs = new GenerationJobs(options)
    }

    async start(): Promise<number> {
        if (this.running !== undefined) return this.running.port
        const handler = createMcpHandler(() => createTools({ ...this.options, jobs: this.jobs }))
        const answer = toNodeHandler(handler)
        let port = 0
        const server = createServer((request, response) => {
            if (!fromLocalProgram(request, port)) {
                response.writeHead(403).end('Umber only answers programs on this computer.')
            } else if (request.url === PATH) {
                // Node always sets both on a server request, and the SDK's types ask for that.
                void answer(request as typeof request & { url: string; method: string }, response)
            } else {
                response.writeHead(404).end(`Umber speaks MCP at http://127.0.0.1:${port}${PATH}`)
            }
        })
        server.requestTimeout = 30_000
        server.headersTimeout = 10_000
        server.keepAliveTimeout = 5_000
        // Agents hold a connection open while they wait for a generation.
        server.maxConnections = 64
        port = await listen(server, this.options.port)
        const close = async () => {
            const closed = new Promise((resolve) => {
                server.close(resolve)
            })
            server.closeAllConnections()
            await Promise.all([closed, handler.close()])
        }
        this.running = { port, close }
        return port
    }

    async stop(): Promise<void> {
        const { running } = this
        this.running = undefined
        await running?.close()
    }

    get busy(): boolean {
        return this.jobs.busy
    }

    /** What the person has to decide before an agent's jobs go on. */
    get question(): SpendQuestion | null {
        return this.jobs.approvals.question
    }

    answer = (question: AnsweredQuestion, answer: SpendAnswer): void => {
        this.jobs.approvals.answer(question, answer)
    }

    /** Forgets settled jobs and deletes the copies agents were given. */
    clear(): void {
        this.jobs.clear()
        this.options.files.clear()
    }
}

/** Resolves with the bound port, which differs from `port` only when that is 0. */
function listen(server: Server, port: number): Promise<number> {
    return new Promise((resolve, reject) => {
        server.once('error', reject)
        server.listen(port, '127.0.0.1', () => {
            server.removeListener('error', reject)
            const address = server.address()
            if (address === null || typeof address === 'string')
                reject(new Error('No loopback address'))
            else resolve(address.port)
        })
    })
}
