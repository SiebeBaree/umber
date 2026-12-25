import { httpFetch } from '../../lib/http'
import {
    AccessError,
    GenerationError,
    LostTouchError,
    moderationError,
    offlineError,
    unexpectedError,
} from './errors'
import type { KeyVerification } from './openai'
import type { EngineRequest } from './request'
import { readJson } from './shared'

/** The OpenRouter API: the key, the call and what a refusal means. */

const API_ROOT = 'https://openrouter.ai/api/v1'

function headersFor(apiKey: string): Readonly<Record<string, string>> {
    return { Authorization: `Bearer ${apiKey}` }
}

export function openRouterHeaders(request: EngineRequest): Readonly<Record<string, string>> {
    return headersFor(request.credentials['apiKey'] ?? '')
}

/** What a finished run says it cost, already in USD. */
export interface OpenRouterUsage {
    readonly usage?: { readonly cost?: number | null }
}

export function reportCharge(request: EngineRequest, body: OpenRouterUsage | null): void {
    const cost = body?.usage?.cost

    if (typeof cost === 'number') {
        request.onCharged?.(cost)
    }
}

interface OpenRouterRefusal {
    readonly error?: {
        readonly message?: string
        readonly metadata?: Readonly<Record<string, unknown>>
    }
}

/** Money refusals, told apart by the limit OpenRouter says was in the way. */
function spendingError(limit: unknown): AccessError {
    if (limit === 'openrouter_in_flight_budget') {
        return new AccessError(
            'Your other runs are still using this OpenRouter credit. Wait for them to finish, or add credit.',
        )
    }

    if (limit === undefined || limit === 'openrouter_credits') {
        return new AccessError(
            'OpenRouter needs at least $1 of credit for pictures and video. Add credit and try again.',
        )
    }

    return new AccessError(
        'This OpenRouter key has reached its spending limit. Raise the limit on OpenRouter and try again.',
    )
}

/** Whether a refusal is about what was asked for. Each maker behind OpenRouter words it differently. */
export function isAboutContent(detail: string): boolean {
    return /moderat|flagged|content.?policy|content.?filter|safety|refusal/iu.test(detail)
}

export async function openRouterError(response: Response): Promise<GenerationError> {
    const { error } = ((await readJson(response)) ?? {}) as OpenRouterRefusal
    const limit = error?.metadata?.['limit_source']
    const { status } = response

    if (status === 401) {
        return new AccessError('OpenRouter rejected the key. Check it in Settings.')
    }

    if (status === 402 || limit !== undefined) {
        return spendingError(limit)
    }

    if (status === 413) {
        return new GenerationError(
            'This is too much for OpenRouter to take at once. Use a shorter prompt or smaller pictures.',
        )
    }

    if (status === 429) {
        return new GenerationError(
            'OpenRouter is getting too many requests from this key. Wait a minute and try again.',
        )
    }

    const detail = JSON.stringify(error ?? {})

    if (status < 500 && isAboutContent(detail)) {
        return moderationError('OpenRouter')
    }

    // A name OpenRouter no longer knows comes back as a plain 400.
    return unexpectedError(
        'OpenRouter',
        status === 400 && /slug|not a valid model|does(?: not|n't) exist/iu.test(detail)
            ? 404
            : status,
    )
}

/** Hands a run to OpenRouter and returns its answer. */
export async function postOpenRouter(
    request: EngineRequest,
    path: 'images' | 'videos',
    json: Readonly<Record<string, unknown>>,
): Promise<unknown> {
    let response: Response

    try {
        response = await httpFetch(`${API_ROOT}/${path}`, {
            headers: openRouterHeaders(request),
            json,
        })
    } catch (error: unknown) {
        throw offlineError('OpenRouter', error)
    }

    // OpenRouter warns that a video job may be running even though it says this.
    if (path === 'videos' && response.status >= 500) {
        throw new LostTouchError(
            'OpenRouter did not say whether it took this run. Look at your activity on OpenRouter before you try again.',
        )
    }

    if (!response.ok) {
        throw await openRouterError(response)
    }

    return readJson(response)
}

interface OpenRouterKey {
    /** What the key may still spend. Null means it has no limit of its own. */
    readonly data?: { readonly limit_remaining?: number | null }
}

/** A free authenticated call: the key's own record, with what is left of its limit. */
export async function verifyOpenRouterKey(apiKey: string): Promise<KeyVerification> {
    let response: Response

    try {
        response = await httpFetch(`${API_ROOT}/key`, { headers: headersFor(apiKey) })
    } catch {
        return {
            ok: false,
            message: 'Could not reach OpenRouter. Check your connection and try again.',
        }
    }

    if (response.status === 401) {
        return {
            ok: false,
            message: 'OpenRouter rejected this key. Paste the full key, starting with sk-or-.',
        }
    }

    if (!response.ok) {
        return {
            ok: false,
            message: `OpenRouter returned an unexpected error (${response.status}).`,
        }
    }

    const body = (await readJson(response)) as OpenRouterKey | null
    const left = body?.data?.limit_remaining

    return typeof left === 'number' && left <= 0
        ? {
              ok: true,
              warning:
                  'The key works, but it has reached its spending limit. Raise the limit on OpenRouter.',
          }
        : { ok: true }
}
