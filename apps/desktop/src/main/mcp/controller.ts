import type { McpSettings, McpStatus } from '@umber/ui/mcp'

import { DEFAULT_SETTINGS, parseSettingsPatch, writeJson } from './preferences'
import { McpListener, type McpListenerOptions } from './server'

const PORT = 19432

export interface McpControllerOptions extends Omit<
    McpListenerOptions,
    'port' | 'settings' | 'settled'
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
            port: PORT,
            settings: () => this.settings,
            // Spend moved, so the settings page's limits should too.
            settled: () => options.changed(this.status()),
        })
    }

    status = (): McpStatus => ({
        ...this.settings,
        limits: this.options.ledger.usage(this.settings.limits),
        listening: this.listening,
        url: `http://127.0.0.1:${PORT}/mcp`,
        error: this.error,
    })

    ready = () => this.serialize(() => this.synchronize())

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
                this.error = `Could not listen on port ${PORT}. Close the app using it, then turn MCP off and on.`
            }
        } else {
            await this.server.stop()
            this.listening = false
        }
        this.options.changed(this.status())
        return this.status()
    }
}
