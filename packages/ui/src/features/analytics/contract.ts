import { z } from 'zod'

/**
 * Everything Umber may tell its makers about how it is used, and nothing else. The
 * main process checks every event against this list, so words, pictures, keys and
 * file names have no way out.
 */

/** A name from Umber's own lists, like a model, a seller or a size. Too short and too plain for a prompt. */
const name = z
    .string()
    .max(64)
    .regex(/^[\w.:/+-]*$/u)
const count = z.int().nonnegative()
const amount = z.number().nonnegative()

const RUN = {
    model: name,
    seller: name,
    kind: z.enum(['image', 'video']),
}

const KEY = { seller: name }

/** What an action was about. The model is only known when that was one picture. */
const PICTURES = { count, model: name.optional() }

const analyticsEvent = z.discriminatedUnion('event', [
    z.strictObject({ event: z.literal('page_viewed'), page: name }),
    z.strictObject({ event: z.literal('shortcut_used'), keys: z.string().max(24) }),
    z.strictObject({ event: z.literal('key_added'), ...KEY }),
    z.strictObject({ event: z.literal('key_refused'), ...KEY }),
    z.strictObject({ event: z.literal('key_removed'), ...KEY }),
    z.strictObject({
        event: z.literal('run_sent'),
        ...RUN,
        count,
        ratio: name,
        resolution: name,
        quality: name,
        /** The length of a clip. */
        clipSeconds: amount,
        by: z.enum(['person', 'agent']),
    }),
    z.strictObject({
        event: z.literal('run_finished'),
        ...RUN,
        ended: z.enum(['made', 'made_some', 'failed', 'stopped']),
        /** Why nothing came of it. */
        reason: z.enum(['refused', 'access', 'lost_touch', 'seller', 'unknown']).optional(),
        seconds: amount.optional(),
        /** What it cost, or the estimate where the seller names no price. */
        usd: amount.optional(),
    }),
    z.strictObject({ event: z.literal('picture_saved'), ...PICTURES }),
    z.strictObject({ event: z.literal('picture_copied'), ...PICTURES }),
    z.strictObject({ event: z.literal('picture_favourited'), ...PICTURES }),
    z.strictObject({ event: z.literal('picture_deleted'), ...PICTURES }),
    z.strictObject({ event: z.literal('agent_connected'), app: name }),
])

export type AnalyticsEvent = z.infer<typeof analyticsEvent>

/** Throws on anything that is not on the list, or that carries more than the list says. */
export function parseAnalyticsEvent(value: unknown): AnalyticsEvent {
    return analyticsEvent.parse(value)
}

/** The shell's side of it: it has the choice, the random ID and the way out. */
export interface AnalyticsBridge {
    /** Null in a build that cannot send anything, where there is nothing to choose. */
    isOn(): Promise<boolean | null>
    /** Off also drops what was not sent yet, and the ID. */
    setOn(on: boolean): Promise<void>
    track(event: AnalyticsEvent): void
    /** Goes on under another ID, so that what comes next cannot be tied to what came before. */
    forget(): Promise<void>
}
