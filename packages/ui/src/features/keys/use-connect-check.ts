import { useState } from 'react'

import { useAttempt } from '../../lib/use-attempt'
import { track } from '../analytics/track'
import type { ProviderId } from '../create/catalog'
import type { KeyProvider, NewConnection } from './key-providers'
import { useKeys } from './keys-context'
import { verifyConnection } from './verify-connection'

/**
 * Where a key stands on its way into the vault. A failure stops it. A warning
 * says what will not work yet and holds the key until it is let through.
 */
type Check =
    | { readonly phase: 'idle' }
    | { readonly phase: 'checking'; readonly provider: KeyProvider }
    | { readonly phase: 'failed'; readonly message: string }
    | {
          readonly phase: 'unverified'
          readonly message: string
          readonly connection: NewConnection
      }

const IDLE: Check = { phase: 'idle' }

/** Hears whose key is in the vault now. */
export type OnSaved = (providerId: ProviderId) => void

function failed(message: string): Check {
    return { phase: 'failed', message }
}

/** Puts a key in the vault, and says where that leaves the check. */
function useSave(onSaved?: OnSaved) {
    const keys = useKeys()

    return async ({ credentials, providerId }: NewConnection): Promise<Check> => {
        try {
            await keys.connect(providerId, credentials)
        } catch {
            return failed('The key could not be saved on this device. Try again.')
        }

        track({ event: 'key_added', seller: providerId })
        onSaved?.(providerId)

        return IDLE
    }
}

/** Checks a key live where that is possible, then saves it. */
export function useConnectCheck(onSaved?: OnSaved) {
    const save = useSave(onSaved)
    const begin = useAttempt()
    const [check, setCheck] = useState(IDLE)

    const connect = async (provider: KeyProvider, credentials: NewConnection['credentials']) => {
        const isLatest = begin()
        setCheck({ phase: 'checking', provider })

        const verdict = await verifyConnection(provider, credentials)
        const connection = { providerId: provider.id, credentials }

        // Another key was entered meanwhile, or nobody is waiting for this one any more.
        if (!isLatest()) {
            return
        }

        if (!verdict.ok) {
            track({ event: 'key_refused', seller: provider.id })
            setCheck(failed(verdict.message))
        } else if (verdict.warning === undefined) {
            setCheck(await save(connection))
        } else {
            setCheck({ phase: 'unverified', message: verdict.warning, connection })
        }
    }

    /** Saves the key a warning is holding. */
    const connectAnyway = async () => {
        if (check.phase === 'unverified') {
            setCheck(await save(check.connection))
        }
    }

    /** Forgets the verdict, and the outcome of a check still going. */
    const reset = () => {
        begin()
        setCheck(IDLE)
    }

    return {
        check,
        connect,
        connectAnyway: () => void connectAnyway(),
        fail: (message: string) => setCheck(failed(message)),
        reset,
    }
}

export type ConnectCheck = ReturnType<typeof useConnectCheck>
