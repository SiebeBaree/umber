import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'

import { parseAnalyticsEvent } from '@umber/ui/analytics'

import { writeJson } from './mcp/preferences'
import { oneAtATime } from './one-at-a-time'

/**
 * How Umber is used, sent to PostHog in the EU under a random ID. On until someone
 * turns it off in Settings. Only the events in `@umber/ui/analytics` go out, and
 * only from a published build: anything else has no project key.
 */

const POSTHOG_URL = 'https://eu.i.posthog.com/batch/'

/** Events that come right after each other go together. */
const SEND_AFTER_MS = 5000

/** What waits for a connection. The oldest go first when there are more. */
const MOST_WAITING = 200

interface Saved {
    readonly on: boolean
    /** Null while it is off, and on the very first start. */
    readonly id: string | null
    /** The version that ran last, to know when an update went in. */
    readonly version: string | null
}

const NEW_INSTALL: Saved = { on: true, id: null, version: null }

/** A choice that cannot be read counts as off: it may have been. */
async function readSaved(path: string): Promise<Saved> {
    let text: string
    try {
        text = await readFile(path, 'utf8')
    } catch (error) {
        const isMissing = error instanceof Error && 'code' in error && error.code === 'ENOENT'
        return { ...NEW_INSTALL, on: isMissing }
    }

    try {
        const { id, on, version } = JSON.parse(text) as Partial<Saved>
        return { on: on === true, id: id ?? null, version: version ?? null }
    } catch {
        return { ...NEW_INSTALL, on: false }
    }
}

interface AnalyticsOptions {
    readonly path: string
    readonly key: string
    readonly version: string
    readonly os: string
    readonly post: (url: string, body: string) => Promise<{ readonly ok: boolean }>
}

export class Analytics {
    private saved = NEW_INSTALL
    private waiting: readonly object[] = []
    private timer: NodeJS.Timeout | undefined
    private readonly inTurn = oneAtATime()

    constructor(private readonly options: AnalyticsOptions) {}

    async start(): Promise<void> {
        const { path, version } = this.options
        this.saved = await readSaved(path)
        const before = this.saved.version
        if (this.saved.on) await this.save({ version, id: this.saved.id ?? randomUUID() })
        this.add('app_opened')
        if (before !== null && before !== version) this.add('update_installed', { from: before })
    }

    get isOn(): boolean {
        return this.saved.on
    }

    setOn = async (on: unknown): Promise<void> => {
        if (typeof on !== 'boolean') throw new Error('Malformed choice')
        this.waiting = []
        await this.save({ on, id: on ? randomUUID() : null })
    }

    forget = async (): Promise<void> => {
        this.waiting = []
        await this.save({ id: this.saved.on ? randomUUID() : null })
    }

    /** For the renderer. Refuses whatever is not on the list. */
    track = (value: unknown): void => {
        const { event, ...properties } = parseAnalyticsEvent(value)
        this.add(event, properties)
    }

    send = async (): Promise<void> => {
        clearTimeout(this.timer)
        this.timer = undefined
        const { key, post } = this.options
        const { id } = this.saved
        const batch = this.waiting
        if (batch.length === 0) return

        this.waiting = []
        const isSent = await post(POSTHOG_URL, JSON.stringify({ api_key: key, batch })).then(
            ({ ok }) => ok,
            () => false,
        )

        // They go along with the next one, unless they were taken back meanwhile.
        if (!isSent && id === this.saved.id)
            this.waiting = [...batch, ...this.waiting].slice(-MOST_WAITING)
    }

    private add(event: string, properties: object = {}): void {
        const { id } = this.saved
        if (id === null) return

        const { os, version } = this.options
        const entry = {
            event,
            // PostHog counts one that is sent twice once.
            uuid: randomUUID(),
            distinct_id: id,
            timestamp: new Date().toISOString(),
            properties: {
                ...properties,
                version,
                os,
                $process_person_profile: false,
                $geoip_disable: true,
            },
        }
        this.waiting = [...this.waiting, entry].slice(-MOST_WAITING)
        this.timer ??= setTimeout(() => void this.send(), SEND_AFTER_MS)
    }

    /** Counts at once, and is written down in turn. */
    private save(change: Partial<Saved>): Promise<void> {
        this.saved = { ...this.saved, ...change }
        return this.inTurn(() => writeJson(this.options.path, this.saved))
    }
}
