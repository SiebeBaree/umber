import { join } from 'node:path'

import type { McpSettings, McpStatus } from '@umber/ui/mcp'

import { MCP_PORT, MCP_URL } from '../../shared/mcp'
import {
    DEFAULT_SETTINGS,
    parseAnswer,
    parseSettingsPatch,
    readSettings,
    writeJson,
} from './preferences'
import { McpListener, type McpListenerOptions } from './server'
import { SpendLedger } from './spend'

export interface McpControllerOptions extends Omit<
    McpListenerOptions,
    'port' | 'settings' | 'updated'
> {
    readonly changed: (status: McpStatus) => void
}

/** Serializes settings writes and listener changes so rapid toggles cannot race. */
export class McpController {
    private readonly server: McpListener
    private listening = false
    private error: string | null = null
    private queue: Promise<unknown> = Promise.resolve()

    constructor(
        private readonly path: string,
        private settings: McpSettings,
        private readonly options: McpControllerOptions,
    ) {
        this.server = new McpListener({
            ...options,
            port: MCP_PORT,
            settings: () => this.settings,
            // The settings page shows what was spent, and any page shows the question.
            updated: () => options.changed(this.status()),
        })
    }

    status = (): McpStatus => ({
        ...this.settings,
        limits: this.options.ledger.usage(this.settings.limits),
        question: this.server.question,
        listening: this.listening,
        url: MCP_URL,
        error: this.error,
    })

    ready = () => this.serialize(() => this.synchronize())

    answer = (question: unknown, answer: unknown): void => {
        this.server.answer(...parseAnswer(question, answer))
    }

    update = (patch: unknown) =>
        this.serialize(async () => {
            const next = { ...this.settings, ...parseSettingsPatch(patch) }
            await writeJson(this.path, next)
            this.settings = next
            return this.synchronize()
        })

    reset = () =>
        this.serialize(async () => {
            // Stop admission before checking work in flight. Otherwise a request can
            // start during the settings write and repopulate an erased gallery. The
            // settings go first, to refuse a request that is still being priced.
            const previous = this.settings
            this.settings = DEFAULT_SETTINGS
            await this.server.stop()
            this.listening = false
            try {
                if (this.server.busy)
                    throw new Error('Wait for the running agent generation before erasing data.')
                await writeJson(this.path, DEFAULT_SETTINGS)
                await this.options.ledger.clear()
                this.server.clear()
            } catch (error: unknown) {
                this.settings = previous
                await this.synchronize()
                throw error
            }
            return this.synchronize()
        })

    get busy(): boolean {
        return this.server.busy
    }

    stop = () => this.server.stop()

    private serialize<T>(operation: () => Promise<T>): Promise<T> {
        const result = this.queue.then(operation)
        this.queue = result.catch(() => null)
        return result
    }

    private async synchronize(): Promise<McpStatus> {
        this.error = null
        if (this.settings.enabled) {
            try {
                await this.server.start()
                this.listening = true
            } catch {
                this.listening = false
                this.error = `Could not listen on port ${MCP_PORT}. Close the app using it, then turn MCP off and on.`
            }
        } else {
            await this.server.stop()
            this.listening = false
        }
        this.options.changed(this.status())
        return this.status()
    }
}

/**
 * The controller for one Umber profile. Both files keep the names they had when
 * agents used an HTTP API, so the access, limits and recorded spend a user
 * already has carry over.
 */
export async function openController(
    profile: string,
    options: Omit<McpControllerOptions, 'ledger'>,
): Promise<McpController> {
    const path = join(profile, 'local-api.json')
    const ledger = await SpendLedger.open(join(profile, 'local-api-spend.json'))
    return new McpController(path, await readSettings(path), { ...options, ledger })
}
