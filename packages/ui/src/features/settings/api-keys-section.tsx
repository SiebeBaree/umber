import { Plus } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'

import { Button } from '../../components/ui/button'
import { useKeys } from '../keys/keys-context'
import { ConnectDialog } from './connect-dialog'
import { ConnectionRow } from './connection-row'
import { KEY_PROVIDERS, type KeyProviderId } from './key-providers'
import { RemoveKeyDialog, type RemoveKeyTarget } from './remove-key-dialog'

/**
 * The connected keys and the way to add one. They live in the shell's vault
 * via the keys context, so what is listed here is exactly what the composer can
 * generate with.
 */

/**
 * The vault's rows joined to what is known about each company, in the order of
 * that list, which puts OpenRouter first. An id from a newer build than this
 * one is skipped rather than crashed on.
 */
function useConnectionRows() {
    const { connections } = useKeys()

    return useMemo(
        () =>
            KEY_PROVIDERS.flatMap((provider) => {
                const connection = connections.find(({ providerId }) => providerId === provider.id)

                return connection === undefined ? [] : [{ provider, connection }]
            }),
        [connections],
    )
}

/**
 * Removing, with the question in front of it: a request parks the connection
 * until the dialog comes back with an answer.
 */
function useRemovalFlow(remove: (providerId: KeyProviderId) => void) {
    const [target, setTarget] = useState<RemoveKeyTarget | null>(null)

    const cancel = useCallback(() => {
        setTarget(null)
    }, [])

    const confirm = useCallback(() => {
        if (target !== null) {
            remove(target.provider.id)
        }

        setTarget(null)
    }, [target, remove])

    return { target, request: setTarget, confirm, cancel }
}

function SectionHeader({ onAdd }: { readonly onAdd: () => void }) {
    return (
        <div className="flex items-center justify-between gap-4">
            <h2 className="font-semibold" id="settings-api-keys">
                Keys
            </h2>
            <Button className="shrink-0" onClick={onAdd} size="sm" variant="glass">
                <Plus aria-hidden />
                Add key
            </Button>
        </div>
    )
}

export function ApiKeysSection() {
    const keys = useKeys()
    const rows = useConnectionRows()
    const [adding, setAdding] = useState(false)

    const remove = useCallback(
        (providerId: KeyProviderId) => {
            void keys.remove(providerId)
        },
        [keys],
    )
    const removal = useRemovalFlow(remove)

    const add = useCallback(() => {
        setAdding(true)
    }, [])

    return (
        <section aria-labelledby="settings-api-keys" className="glass rounded-3xl p-6">
            <SectionHeader onAdd={add} />

            {rows.length === 0 ? null : (
                <ul className="mt-3 -mb-2">
                    {rows.map(({ connection, provider }) => (
                        <ConnectionRow
                            connection={connection}
                            key={provider.id}
                            onRemove={removal.request}
                            provider={provider}
                        />
                    ))}
                </ul>
            )}

            <ConnectDialog onOpenChange={setAdding} open={adding} title="Add a key" />

            <RemoveKeyDialog
                onCancel={removal.cancel}
                onConfirm={removal.confirm}
                target={removal.target}
            />
        </section>
    )
}
