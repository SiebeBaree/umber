import { httpFetch } from '../../lib/http'
import type { GenerationMode } from '../create/catalog'
import {
    AccessError,
    GenerationError,
    moderationError,
    offlineError,
    unexpectedError,
} from './errors'
import type { KeyVerification } from './openai'
import type { EngineRequest } from './request'
import { readJson, wait } from './shared'

/** The Gemini API: the key, the call and what a refusal means. Images and video both use it. */

const API_ROOT = 'https://generativelanguage.googleapis.com/v1beta'

/** A key pasted this recently may be one Google is still switching on. */
const NEW_KEY_MS = 2 * 60_000
const KEEP_TRYING_MS = 70_000
const RETRY_MS = 5000

/** When each key was last pasted, for as long as Umber stays open. */
const pastedAt = new Map<string, number>()

export function googleKeyOf(request: EngineRequest): string {
    return request.credentials['apiKey'] ?? ''
}

export function googleHeaders(apiKey: string): Readonly<Record<string, string>> {
    return { 'x-goog-api-key': apiKey }
}

export function googleUrl(path: string): string {
    return `${API_ROOT}/${path}`
}

/**
 * Calls Google, and gives a key that was just made time to start working.
 *
 * Google needs up to a minute to switch on a new key and answers 401 until
 * then. A refused key runs nothing, so asking again never costs anything.
 */
async function callGoogle(apiKey: string, path: string, json?: unknown): Promise<Response> {
    const started = Date.now()
    const isNew = started - (pastedAt.get(apiKey) ?? 0) < NEW_KEY_MS

    for (;;) {
        const response = await httpFetch(googleUrl(path), {
            headers: googleHeaders(apiKey),
            ...(json === undefined ? {} : { json }),
        })

        if (response.status !== 401 || !isNew || Date.now() - started >= KEEP_TRYING_MS) {
            return response
        }

        await wait(RETRY_MS)
    }
}

/** Hands a run to Google and returns its answer, or throws what went wrong. */
export async function postGoogle(
    request: EngineRequest,
    path: string,
    json: unknown,
): Promise<unknown> {
    let response: Response

    try {
        response = await callGoogle(googleKeyOf(request), path, json)
    } catch (error: unknown) {
        throw offlineError('Google', error)
    }

    if (!response.ok) {
        throw await toGoogleError(response, request.mode)
    }

    return readJson(response)
}

/**
 * What a full quota means, from whatever Google wrote next to it. A key without
 * billing has a quota of zero for images and video, which reads very different
 * from a busy minute on a key that pays.
 */
export function googleQuotaError(detail: string, mode: GenerationMode): GenerationError {
    return new GenerationError(
        /free.?tier|limit: 0\b|quota_exceeded/iu.test(detail)
            ? `Google makes no ${mode === 'video' ? 'video' : 'pictures'} with this key yet. Turn on billing in Google AI Studio.`
            : 'Google is getting too many requests from this key. Wait a minute and try again.',
    )
}

export async function toGoogleError(
    response: Response,
    mode: GenerationMode,
): Promise<GenerationError> {
    // Google words the same refusal differently per API, so all of it is searched.
    const detail = JSON.stringify(await readJson(response))

    if (response.status === 401 || (response.status === 400 && /API.?key/iu.test(detail))) {
        return new AccessError('Google rejected the key. Check it in Settings.')
    }

    if (response.status === 402) {
        return new AccessError(
            'Your Google AI Studio credit is used up. Add some there and try again.',
        )
    }

    if (response.status === 403) {
        return new AccessError(
            'Google does not let this key make this. Check the project and its billing in Google AI Studio.',
        )
    }

    if (response.status === 429) {
        return googleQuotaError(detail, mode)
    }

    if (/safety|prohibited_content|blocklist|content_blocked/iu.test(detail)) {
        return moderationError('Google')
    }

    return unexpectedError('Google', response.status)
}

/** A free authenticated call: lists one model, which proves the key works. */
export async function verifyGoogleKey(apiKey: string): Promise<KeyVerification> {
    pastedAt.set(apiKey, Date.now())
    let response: Response

    try {
        response = await callGoogle(apiKey, 'models?pageSize=1')
    } catch {
        return {
            ok: false,
            message: 'Could not reach Google. Check your connection and try again.',
        }
    }

    if (response.ok) {
        return { ok: true }
    }

    if (response.status === 401) {
        return {
            ok: false,
            message:
                'Google still refuses this key after a minute. Paste the full key from Google AI Studio. It starts with AQ. or AIza.',
        }
    }

    if (response.status === 400) {
        return {
            ok: false,
            message:
                'Google rejected this key. Paste the full key from Google AI Studio. It starts with AQ. or AIza.',
        }
    }

    if (response.status === 403) {
        return {
            ok: false,
            message:
                'Google knows this key but does not allow it here. Make a new one in Google AI Studio.',
        }
    }

    return { ok: false, message: `Google returned an unexpected error (${response.status}).` }
}
