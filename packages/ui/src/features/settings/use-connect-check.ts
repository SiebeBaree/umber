import { useCallback, useRef, useState } from 'react'

import { useKeys } from '../keys/keys-context'
import type { KeyProvider, KeyProviderId, NewConnection } from './key-providers'
import { verifyConnection } from './verify-connection'

/**
 * Where a key stands on its way into the vault. A failure stops it. A warning
 * says what will not work yet and holds the key until it is let through.
 */
export type CheckState =
    | { readonly phase: 'idle' }
    | { readonly phase: 'checking'; readonly name: string }
    | { readonly phase: 'failed'; readonly message: string }
    | {
          readonly phase: 'unverified'
          readonly message: string
          readonly connection: NewConnection
      }

const IDLE: CheckState = { phase: 'idle' }

export interface ConnectCheck {
    readonly check: CheckState
    /** Checks a key live where that is possible, then saves it. */
    readonly connect: (
        provider: KeyProvider,
        credentials: Readonly<Record<string, string>>,
    ) => Promise<void>
    /** Saves the key a warning is holding. */
    readonly connectAnyway: () => void
    readonly fail: (message: string) => void
    /** Forgets the verdict, and the outcome of a check still going. */
    readonly reset: () => void
}

const NOT_SAVED: CheckState = {
    phase: 'failed',
    message: 'The key could not be saved on this device. Try again.',
}

/** Saves a key that passed, and says what is wrong with any other. */
async function judge(
    verdict: Awaited<ReturnType<typeof verifyConnection>>,
    connection: NewConnection,
    save: (connection: NewConnection) => Promise<void>,
    setCheck: (state: CheckState) => void,
) {
    if (!verdict.ok) {
        setCheck({ phase: 'failed', message: verdict.message })
    } else if (verdict.warning === undefined) {
        await save(connection)
    } else {
        setCheck({ phase: 'unverified', message: verdict.warning, connection })
    }
}

/** Puts a key in the vault and passes on whether that was all there was to it. */
function useSave(
    onSaved: (providerId: KeyProviderId) => string | null,
    setCheck: (state: CheckState) => void,
) {
    const keys = useKeys()

    return useCallback(
        async (connection: NewConnection) => {
            try {
                await keys.connect(connection.providerId, connection.credentials)
            } catch {
                return setCheck(NOT_SAVED)
            }

            const missing = onSaved(connection.providerId)

            return setCheck(missing === null ? IDLE : { phase: 'failed', message: missing })
        },
        [keys, onSaved, setCheck],
    )
}

/** `onSaved` hears whose key is in the vault, and may answer why that is not enough. */
export function useConnectCheck(
    onSaved: (providerId: KeyProviderId) => string | null,
): ConnectCheck {
    const [check, setCheck] = useState<CheckState>(IDLE)
    const latest = useRef(0)

    const save = useSave(onSaved, setCheck)

    const connect = useCallback<ConnectCheck['connect']>(
        async (provider, credentials) => {
            latest.current += 1

            const attempt = latest.current
            setCheck({ phase: 'checking', name: provider.name })
            const verdict = await verifyConnection(provider, credentials)

            // Another key was entered meanwhile, or the dialog closed.
            if (attempt === latest.current) {
                await judge(verdict, { providerId: provider.id, credentials }, save, setCheck)
            }
        },
        [save],
    )

    const connectAnyway = useCallback(() => {
        if (check.phase === 'unverified') {
            void save(check.connection)
        }
    }, [check, save])

    const fail = useCallback((message: string) => setCheck({ phase: 'failed', message }), [])

    const reset = useCallback(() => {
        latest.current += 1
        setCheck(IDLE)
    }, [])

    return { check, connect, connectAnyway, fail, reset }
}
