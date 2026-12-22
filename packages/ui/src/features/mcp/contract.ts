/** What agents may generate. One of the two kinds is always allowed while MCP is on. */
export type AgentAccess = 'images' | 'videos' | 'both'

export type MediaKind = 'image' | 'video'

/** A rolling window in days, or null to count every agent request ever made. */
export type LimitPeriod = 1 | 7 | 30 | null

/** Agent requests are rejected once their estimates would pass `usd` within `days`. */
export interface SpendingLimit {
    readonly usd: number
    readonly days: LimitPeriod
}

/** What the shell persists. No provider credentials ever travel through here. */
export interface McpSettings {
    readonly enabled: boolean
    readonly access: AgentAccess
    readonly limits: readonly SpendingLimit[]
}

/** A limit with the estimated agent spend it has counted so far. */
export interface LimitUsage extends SpendingLimit {
    readonly spent: number
}

/** Shell-owned listener state, as the settings page shows it. */
export interface McpStatus extends Omit<McpSettings, 'limits'> {
    readonly limits: readonly LimitUsage[]
    readonly listening: boolean
    /** The endpoint agents connect to. */
    readonly url: string
    readonly error: string | null
}

/** An image the shell read from disk because an agent named its path. */
export interface ReferenceImage {
    readonly name: string
    readonly mediaType: 'image/png' | 'image/jpeg' | 'image/webp'
    readonly bytes: Uint8Array<ArrayBuffer>
}

interface SharedRequest {
    readonly model: string
    readonly prompt: string
    readonly aspectRatio?: string | undefined
    readonly resolution?: string | undefined
    readonly references: readonly ReferenceImage[]
}

export interface ImageRequest extends SharedRequest {
    readonly kind: 'image'
    readonly quality?: string | undefined
    readonly count: number
}

export interface VideoRequest extends SharedRequest {
    readonly kind: 'video'
    readonly durationSeconds?: number | undefined
    readonly firstFrame?: ReferenceImage | undefined
    readonly lastFrame?: ReferenceImage | undefined
}

export type GenerationRequest = ImageRequest | VideoRequest

/** Catalog figures in USD. Null means the catalog cannot price the request. */
export interface CostEstimate {
    readonly currency: 'USD'
    readonly estimatedCost: number | null
    readonly estimatedTotalCost: number | null
    readonly note: string
}

/** A finished image or clip on its way to the shell, which writes it to disk. */
export interface MediaFile {
    readonly id: string
    readonly fileName: string
    readonly mediaType: string
    readonly bytes: Uint8Array<ArrayBuffer>
}

/** Fields the shell forwards to the agent without reading them. */
type Details = Readonly<Record<string, unknown>>

/** Every call the shell makes into the renderer, with what comes back. */
export interface McpCalls {
    readonly models: {
        readonly input: MediaKind
        readonly output: {
            readonly connected: readonly Details[]
            /** Names only. An agent cannot use these, and the full catalog is a long read. */
            readonly notConnected: readonly Details[]
        }
    }
    readonly estimate: {
        readonly input: GenerationRequest
        readonly output: CostEstimate & { readonly settings: object }
    }
    readonly generate: {
        readonly input: GenerationRequest
        readonly output: CostEstimate & {
            readonly details: Details
            readonly outputs: readonly MediaFile[]
        }
    }
    readonly creation: {
        readonly input: { readonly id: string; readonly kinds: readonly MediaKind[] }
        readonly output: { readonly details: Details; readonly file: MediaFile }
    }
}

export type McpAction = keyof McpCalls

export type McpRequest = {
    readonly [Action in McpAction]: {
        readonly id: string
        readonly action: Action
        readonly input: McpCalls[Action]['input']
    }
}[McpAction]

export type McpReply<Action extends McpAction = McpAction> =
    | { readonly ok: true; readonly value: McpCalls[Action]['output'] }
    /** Null when something broke, which leaves open whether a provider charged for it. */
    | { readonly ok: false; readonly message: string | null }

/** A failure whose message is written for the agent. Any other error stays private. */
export class AgentError extends Error {}

export interface McpBridge {
    status(): Promise<McpStatus>
    /** Persists any subset of the settings; the shell validates and answers with the new status. */
    update(patch: Partial<McpSettings>): Promise<McpStatus>
    reset(): Promise<McpStatus>
    onStatus(listener: (status: McpStatus) => void): () => void
    /** Attaches the existing generation engine and storage to the shell's MCP endpoint. */
    handle(handler: (request: McpRequest) => Promise<McpReply>): () => void
}
