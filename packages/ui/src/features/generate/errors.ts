/* eslint-disable eslint/max-classes-per-file -- The others are the first one with a different fate. */
import { neverLeft } from '../../lib/net-errors'

/**
 * Thrown for anything the user can act on; `message` is display-ready. Shared
 * by every provider integration, so the composer can tell an actionable
 * failure from a programming error with one `instanceof`.
 *
 * Every message here is written for someone who has never read an API
 * reference. They pasted a key once and typed a sentence; whatever a provider
 * calls its own failure, what reaches them is what it means for their picture
 * and what they can do next.
 */
export class GenerationError extends Error {}

/**
 * Umber lost sight of a run without the provider saying it failed: the network
 * dropped, or it took too long. The provider may still make it and charge for it.
 * A video job that was already accepted keeps its ticket and is asked about again.
 */
export class LostTouchError extends GenerationError {}

/**
 * There is no key, or the provider refuses the key or the account behind it.
 * That says nothing about a video job it already took, so that one keeps its
 * ticket too, and is asked about again once a key that pays for it is connected.
 */
export class AccessError extends GenerationError {}

/** The maker will not make this, whatever the key. */
export class RefusedError extends GenerationError {}

/**
 * One network-failure sentence, phrased the same for every provider. `cause` is
 * what the request broke on. One that never left is an ordinary failure, because
 * the provider cannot have made anything of it.
 */
export function offlineError(providerName: string, cause: unknown): GenerationError {
    const Reason = neverLeft(cause) ? GenerationError : LostTouchError

    return new Reason(
        `Umber could not reach ${providerName}. Check your internet connection and try again.`,
    )
}

/** For a maker that takes a run and gives Umber nothing to ask about it with. It may be made and billed. */
export function nothingToFollowError(providerName: string): LostTouchError {
    return new LostTouchError(
        `${providerName} took this run but did not say how to follow it. Look at your ${providerName} account before you try again.`,
    )
}

/**
 * The catch-all for a response nobody planned for.
 *
 * Providers answer with their own error text, written for whoever wrote the
 * integration — parameter names, model ids, quota codes. None of that means
 * anything to the person waiting on a picture, so what the status *implies* is
 * said instead, and the sentence ends with something to do about it.
 */
export function unexpectedError(providerName: string, status: number): GenerationError {
    if (status === 400 || status === 422) {
        return new GenerationError(
            `${providerName} could not work with this request. Try rewording the prompt, or a different size.`,
        )
    }

    if (status === 401) {
        return new AccessError(`${providerName} rejected the API key. Check it in Settings.`)
    }

    // The key is known. What stops the run is an unpaid bill, a quota or a model it may not use.
    if (status === 403) {
        return new AccessError(
            `${providerName} does not let this key make this. Check your ${providerName} account.`,
        )
    }

    if (status === 404) {
        return new GenerationError(
            `${providerName} no longer offers this model. Pick another one and try again.`,
        )
    }

    if (status === 408 || status === 504) {
        return new LostTouchError(`${providerName} took too long to answer. Try again.`)
    }

    if (status >= 500) {
        return new GenerationError(
            `${providerName} is having trouble on their end. Try again in a minute.`,
        )
    }

    return new GenerationError(`${providerName} could not make this one. Try again.`)
}

/**
 * The refusal every provider hands back for a prompt it will not make. Their
 * own wording for this ranges from a policy id to a bare `content_violation`,
 * and none of it says the one useful thing: try describing it another way.
 */
export function moderationError(providerName: string): RefusedError {
    return new RefusedError(
        `${providerName} would not make this one. The prompt goes against their content rules, so try describing it differently.`,
    )
}

/** The sentence to show for a thrown value, whatever it turns out to be. */
export function messageOf(error: unknown): string {
    return error instanceof GenerationError
        ? error.message
        : 'Something went wrong while generating. Try again.'
}
