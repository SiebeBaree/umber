import { useState } from 'react'

import { ProviderMark } from '../create/catalog/provider-mark'
import { KeyEntry } from '../keys/key-entry'
import { findKeyProvider, KEY_PROVIDERS, type KeyProvider } from '../keys/key-providers'
import { useKeys } from '../keys/keys-context'
import type { OnSaved } from '../keys/use-connect-check'
import {
    BRIEF_MS,
    PASSING_MS,
    undoWith,
    useNotifications,
} from '../notifications/notifications-context'
import { Maker } from './maker'
import { Column, Group, Note, RemoveButton, Row } from './rows'

type Credentials = Readonly<Record<string, string>>

/** A key that is in. Taking it out can be undone for as long as the notice stays. */
function Connected({
    keyTail,
    provider: { id, name, unlocks },
}: {
    readonly keyTail: string
    readonly provider: KeyProvider
}) {
    const keys = useKeys()
    const { notify } = useNotifications()

    const putBack = (credentials: Credentials) =>
        keys
            .connect(id, credentials)
            .catch(() =>
                notify({ title: 'The key could not be put back', body: 'Paste it again.' }),
            )

    const remove = async () => {
        const tell = (credentials: Credentials | null) =>
            notify({
                title: `The ${name} key is removed`,
                ...(credentials && { action: undoWith(() => void putBack(credentials)) }),
                lifetime: PASSING_MS,
            })

        try {
            const credentials = await keys.credentials(id)
            await keys.remove(id)
            tell(credentials)
        } catch {
            notify({ title: 'The key could not be removed', body: 'Try again.' })
        }
    }

    return (
        <Row detail={unlocks} icon={<ProviderMark className="size-5" provider={id} />} title={name}>
            <span className="text-soft">ends in {keyTail}</span>
            <RemoveButton label={`Remove the ${name} key`} onClick={() => void remove()} />
        </Row>
    )
}

export function KeysTab() {
    const { connectedProviders, connections } = useKeys()
    const { notify } = useNotifications()
    const [open, setOpen] = useState<KeyProvider>()
    const others = KEY_PROVIDERS.filter(({ id }) => !connectedProviders.has(id))
    const title = connections.length === 0 ? 'Pick a maker to start with' : 'Add another maker'

    const onSaved: OnSaved = (id) => {
        setOpen(undefined)
        notify({ title: `${findKeyProvider(id).name} is connected`, lifetime: BRIEF_MS })

        return null
    }

    return (
        <Column>
            <KeyEntry
                action="Add"
                className="mb-3 h-13.5 rounded-bar bg-white pe-2.5 ps-4 shadow-low outline-accent focus-within:outline-2"
                likely={open}
                onSaved={onSaved}
                placeholder="Paste a key, Umber sees whose it is"
            />
            {connections.toReversed().map(({ keyTail, providerId }) => {
                const provider = KEY_PROVIDERS.find(({ id }) => id === providerId)

                return provider === undefined ? null : (
                    <Connected key={providerId} keyTail={keyTail} provider={provider} />
                )
            })}
            {others.length === 0 ? null : (
                <Group title={title}>
                    {others.map((provider) => (
                        <Maker
                            isOpen={open === provider}
                            key={provider.id}
                            onSaved={onSaved}
                            onToggle={() => setOpen(open === provider ? undefined : provider)}
                            provider={provider}
                        />
                    ))}
                </Group>
            )}
            <Note>
                Keys stay in the keychain of this computer. OpenRouter adds a fee when you buy
                credit, so $5 costs $5.80 there.
            </Note>
        </Column>
    )
}
