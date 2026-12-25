import type { AspectRatio, GenerationMode } from '../create/catalog'

/**
 * Everything a provider integration is handed for one run. One shape for both
 * modes: image runs carry a zero duration, video runs a count of one, and each
 * integration reads only the fields its API speaks.
 */
export interface EngineRequest {
    readonly mode: GenerationMode
    /** Whose key pays, which is also the integration that runs it. */
    readonly providerId: string
    /** Field id → value, exactly as the provider's credential form declares. */
    readonly credentials: Readonly<Record<string, string>>
    /** Catalog id; integrations translate to their wire names. */
    readonly modelId: string
    /** The seller's name for the model, on a run that goes through OpenRouter or Runway. */
    readonly listingId?: string | undefined
    readonly prompt: string
    readonly count: number
    readonly ratio: AspectRatio
    readonly resolution: string
    readonly quality: string
    readonly durationSeconds: number
    /** Reference images guiding the run, where the model accepts them. */
    readonly references: readonly File[]
    /** The still a video run starts from, where one was attached. */
    readonly firstFrame?: File | undefined
    /** The still a video run renders towards; only models that declare it. */
    readonly lastFrame?: File | undefined
    /**
     * Where a run that fans out into several independent calls reports one of
     * them failing while its siblings land. `charged` is whether that one may be
     * billed without the provider having named a price. Absent for anything that
     * is a single call, which either works or throws.
     */
    readonly onAttemptFailed?: (message: string, charged: 'no' | 'maybe') => void
    /**
     * Where a provider that says what it charged is heard, in USD. May be called
     * once per call of a fanned-out run; the amounts add up.
     */
    readonly onCharged?: (usd: number) => void
    /**
     * The provider's own id for a video job it has already accepted. Set when a
     * run is picked up again after a restart: the integration then skips the
     * submit and goes straight to waiting for the clip.
     */
    readonly ticket?: string | undefined
    /**
     * Called once the provider has taken the run, because from then on it may
     * charge for it. A video hands over its id, so that it can be written down.
     * A picture has none: it is not picked up again after a restart.
     */
    readonly onAccepted?: (ticket?: string) => void
}
