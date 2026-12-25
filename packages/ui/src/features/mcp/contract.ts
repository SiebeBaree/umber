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

/**
 * What the person is asked before an agent spends more than a dollar at once.
 * The shell words it, because the system notification says the same.
 */
export interface SpendQuestion {
    /** The jobs it is about. An answer covers these and never one that came later. */
    readonly jobs: readonly string[]
    /** "Claude Code wants to spend $3.30" */
    readonly title: string
    /** "24 pictures, Nano Banana 3" */
    readonly detail: string
    /** What agents may spend today without asking again, when the answer is `today`. */
    readonly untilUsd: number
}

export type SpendAnswer = 'once' | 'today' | 'no'

/** The part of a question that goes back with its answer: exactly what the person saw. */
export type AnsweredQuestion = Pick<SpendQuestion, 'jobs' | 'untilUsd'>

/** Shell-owned listener state, as the settings page shows it. */
export interface McpStatus extends Omit<McpSettings, 'limits'> {
    readonly limits: readonly LimitUsage[]
    /** Waiting for an answer. Null when nothing is. */
    readonly question: SpendQuestion | null
    readonly listening: boolean
    /** The endpoint agents connect to. */
    readonly url: string
    readonly error: string | null
}

/** An app on this computer that can use Umber, and whether it already does. */
export interface AgentApp {
    readonly id: 'claude-code' | 'codex' | 'cursor'
    readonly name: string
    readonly connected: boolean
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
    /** Shared by the requests of one comparison, so Umber shows their results side by side. */
    readonly runId?: string | undefined
    /** When it counts as asked for, which keeps the models of a comparison in their order. */
    readonly askedAt?: number | undefined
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
        readonly output: CostEstimate & {
            readonly settings: object
            readonly modelName: string
            /** Whether a key that sells the model is in Umber. Without one it can be priced, not run. */
            readonly connected: boolean
        }
    }
    readonly generate: {
        readonly input: GenerationRequest
        readonly output: CostEstimate & {
            /** What the provider said it charged, in USD. Null when it did not say, or not for everything. */
            readonly chargedCost: number | null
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
    | {
          readonly ok: false
          readonly message: string | null
          readonly charged?: AgentError['charged']
      }

/** A failure whose message is written for the agent. Any other error stays private. */
export class AgentError extends Error {
    constructor(
        message: string,
        /** `maybe` when a provider took the work or never answered, so it still counts as spent. */
        readonly charged: 'no' | 'maybe' = 'no',
    ) {
        super(message)
    }
}

export interface McpBridge {
    status(): Promise<McpStatus>
    /** Persists any subset of the settings; the shell validates and answers with the new status. */
    update(patch: Partial<McpSettings>): Promise<McpStatus>
    /**
     * Turns agents off and forgets what they spent. Resolves with false, and
     * changes nothing, while something they asked for is waiting or being made.
     */
    reset(): Promise<boolean>
    onStatus(listener: (status: McpStatus) => void): () => void
    /** Answers the question in the status. */
    answer(question: AnsweredQuestion, answer: SpendAnswer): Promise<void>
    /** The agent apps installed on this computer. */
    apps(): Promise<readonly AgentApp[]>
    /** Adds Umber to one app's own settings. Resolves with the list as it is afterwards. */
    connect(app: AgentApp['id']): Promise<readonly AgentApp[]>
    /** Takes Umber out of them again. Resolves with the same list. */
    disconnect(app: AgentApp['id']): Promise<readonly AgentApp[]>
    /** Attaches the existing generation engine and storage to the shell's MCP endpoint. */
    handle(handler: (request: McpRequest) => Promise<McpReply>): () => void
}
