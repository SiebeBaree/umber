import { verifyBflKey } from '../generate/bfl'
import { verifyGoogleKey } from '../generate/google-api'
import { verifyImagineArtKey } from '../generate/imagineart'
import { verifyOpenAiKey, type KeyVerification } from '../generate/openai'
import { verifyOpenRouterKey } from '../generate/openrouter-api'
import { verifyRecraftKey } from '../generate/recraft'
import { verifyRunwayKey } from '../generate/runway-api'
import { verifyXaiKey } from '../generate/xai'
import type { KeyProvider } from './key-providers'

/**
 * Checks credentials against the provider before they are saved, where the
 * provider offers a free authenticated call to check against. Providers
 * without one connect on trust and fail at first use instead — worse, which
 * is why checkers are worth adding as vendors grow them.
 */

type Verifier = (apiKey: string) => Promise<KeyVerification>

const VERIFIERS: Readonly<Record<string, Verifier>> = {
    openrouter: verifyOpenRouterKey,
    openai: verifyOpenAiKey,
    google: verifyGoogleKey,
    blackForestLabs: verifyBflKey,
    recraft: verifyRecraftKey,
    runway: verifyRunwayKey,
    xai: verifyXaiKey,
    imagineart: verifyImagineArtKey,
}

export function verifyConnection(
    provider: KeyProvider,
    credentials: Readonly<Record<string, string>>,
): Promise<KeyVerification> {
    const verify = VERIFIERS[provider.id]

    if (verify !== undefined) {
        return verify(credentials['apiKey']?.trim() ?? '')
    }

    return Promise.resolve({ ok: true })
}
