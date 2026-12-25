import type { ProviderId } from '../create/catalog'
import { verifyBflKey } from '../generate/bfl'
import { verifyGoogleKey } from '../generate/google-api'
import { verifyHiggsfieldKey } from '../generate/higgsfield'
import { verifyImagineArtKey } from '../generate/imagineart'
import { verifyOpenAiKey, type KeyVerification } from '../generate/openai'
import { verifyOpenRouterKey } from '../generate/openrouter-api'
import { verifyRecraftKey } from '../generate/recraft'
import { verifyRunwayKey } from '../generate/runway-api'
import { verifyXaiKey } from '../generate/xai'
import { API_KEY, type KeyProvider } from './key-providers'

/**
 * Checks credentials against the provider before they are saved, where the
 * provider offers a free authenticated call to check against. Providers
 * without one connect on trust and fail at first use instead — worse, which
 * is why checkers are worth adding as vendors grow them.
 */

type Credentials = Readonly<Record<string, string>>

/** Gets the key, and next to it whatever else the provider asked for. */
type Verifier = (apiKey: string, credentials: Credentials) => Promise<KeyVerification>

const VERIFIERS: Readonly<Partial<Record<ProviderId, Verifier>>> = {
    openrouter: verifyOpenRouterKey,
    openai: verifyOpenAiKey,
    google: verifyGoogleKey,
    blackForestLabs: verifyBflKey,
    recraft: verifyRecraftKey,
    runway: verifyRunwayKey,
    xai: verifyXaiKey,
    imagineart: verifyImagineArtKey,
    higgsfield: verifyHiggsfieldKey,
}

export function verifyConnection(
    provider: KeyProvider,
    credentials: Credentials,
): Promise<KeyVerification> {
    const verify = VERIFIERS[provider.id]

    return verify === undefined
        ? Promise.resolve({ ok: true })
        : verify(credentials[API_KEY]?.trim() ?? '', credentials)
}
