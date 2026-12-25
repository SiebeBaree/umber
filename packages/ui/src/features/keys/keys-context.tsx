import { useEffect, useState, type ReactNode } from 'react'

import { requiredContext } from '../../lib/required-context'
import { localVault, type KeyVault, type VaultConnection } from './vault'

/**
 * The single source of truth for which providers are connected. Loaded from
 * the vault once at startup, then kept in sync as keys are added and removed —
 * so Settings, the list of models and the bar all agree.
 */
export interface KeysApi {
    /** False until the vault has answered; gates "no keys yet" empty states. */
    readonly ready: boolean
    readonly connections: readonly VaultConnection[]
    readonly connectedProviders: ReadonlySet<string>
    readonly connect: (
        providerId: string,
        credentials: Readonly<Record<string, string>>,
    ) => Promise<void>
    readonly remove: (providerId: string) => Promise<void>
    readonly credentials: (providerId: string) => Promise<Readonly<Record<string, string>> | null>
}

const [KeysContext, useKeys] = requiredContext<KeysApi>('keys')

export { useKeys }

interface KeysProviderProps {
    readonly vault?: KeyVault | undefined
    readonly children: ReactNode
}

/** The visible tail of a credential, enough to tell keys apart later. */
function keyTailOf(credentials: Readonly<Record<string, string>>): string {
    const primary = Object.values(credentials)[0]?.trim() ?? ''

    return primary.slice(-4)
}

/** Umber no longer works with Reve, so Settings has no row to see or remove its key in. */
const RETIRED = 'reve'

/** What the vault holds, after throwing out a key that nothing can use any more. */
async function openVault(vault: KeyVault): Promise<readonly VaultConnection[]> {
    const listed = await vault.list()
    const kept = listed.filter(({ providerId }) => providerId !== RETIRED)

    if (kept.length < listed.length) {
        // One that will not go is tried again on the next start.
        await vault.remove(RETIRED).catch(() => null)
    }

    return kept
}

/** The vault's list, loaded once per vault, plus the setter mutations use. */
function useVaultList(vault: KeyVault) {
    const [connections, setConnections] = useState<readonly VaultConnection[]>([])
    const [ready, setReady] = useState(false)

    useEffect(() => {
        let cancelled = false

        const load = async () => {
            // One that cannot be read behaves as an empty one. Connecting a key
            // again says what is wrong, if it still is.
            const kept = await openVault(vault).catch(() => [])

            if (!cancelled) {
                setConnections(kept)
                setReady(true)
            }
        }

        void load()

        return () => {
            cancelled = true
        }
    }, [vault])

    return { connections, setConnections, ready }
}

export function KeysProvider({ children, vault = localVault }: KeysProviderProps) {
    const { connections, ready, setConnections } = useVaultList(vault)

    /** The list without a provider, and with what takes its place. */
    const replace = (providerId: string, next: readonly VaultConnection[]) =>
        setConnections((current) => [
            ...current.filter((connection) => connection.providerId !== providerId),
            ...next,
        ])

    const api: KeysApi = {
        ready,
        connections,
        connectedProviders: new Set(connections.map(({ providerId }) => providerId)),
        connect: async (providerId, credentials) => {
            const keyTail = keyTailOf(credentials)

            replace(providerId, [await vault.save({ providerId, credentials, keyTail })])
        },
        remove: async (providerId) => {
            await vault.remove(providerId)
            replace(providerId, [])
        },
        credentials: (providerId) => vault.credentials(providerId),
    }

    return <KeysContext value={api}>{children}</KeysContext>
}
