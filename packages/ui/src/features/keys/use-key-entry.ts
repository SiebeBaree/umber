import { useState } from 'react'

import { keyOwner } from './key-owner'
import { API_KEY, KEY_PROVIDERS, type CredentialField, type KeyProvider } from './key-providers'
import { useConnectCheck, type OnSaved } from './use-connect-check'

export interface KeyEntryOptions {
    /** Everyone whose key would do. Without it, anyone's. */
    readonly sellers?: readonly KeyProvider[] | undefined
    /** Whoever a key is from that does not say so itself, where the page has an idea. */
    readonly likely?: KeyProvider | undefined
    readonly onSaved: OnSaved
}

type Values = Readonly<Record<string, string>>

/** What a field holds before anyone touched it: a choice stands on its first option. */
function valueOf(field: CredentialField, values: Values): string {
    return values[field.id] ?? (field.kind === 'choice' ? field.options[0].value : '')
}

/** What a company wants to know besides the key, with what was filled in so far. */
function useMore() {
    const [values, setValues] = useState<Values>({})

    return {
        fieldsOf: ({ more = [] }: KeyProvider) =>
            more.map((field) => ({ field, value: valueOf(field, values) })),
        fill: (id: string, value: string) => setValues((current) => ({ ...current, [id]: value })),
    }
}

/**
 * One field for any key. Most keys say whose they are. For the others it asks,
 * and a company that wants more than the key gets its other fields too.
 */
export function useKeyEntry({ likely, onSaved, sellers = KEY_PROVIDERS }: KeyEntryOptions) {
    const [key, setKey] = useState('')
    const [answer, setAnswer] = useState<KeyProvider | 'asked' | null>(null)
    const more = useMore()
    const { check, connect, connectAnyway, fail, reset } = useConnectCheck((id) => {
        const missing = onSaved(id)
        setKey((current) => (missing === null ? '' : current))

        return missing
    })

    const typed = key.trim()
    const isAsking = answer === 'asked'
    const said = isAsking ? undefined : (answer ?? likely)
    const owner = typed === '' ? undefined : (keyOwner(typed, sellers) ?? said)
    const fields = owner === undefined ? [] : more.fieldsOf(owner)

    const write = (text: string) => {
        setKey(text)
        setAnswer(null)
        reset()
    }
    const fill = (id: string, value: string) => {
        more.fill(id, value)
        reset()
    }
    const give = (provider: KeyProvider) => {
        const others = more.fieldsOf(provider).map(({ field, value }) => [field.id, value.trim()])

        void connect(provider, Object.fromEntries([[API_KEY, typed], ...others]))
    }
    const send = () => {
        if (/\s/u.test(typed)) {
            fail('That does not look like a key. Copy it again.')
        } else if (owner !== undefined) {
            give(owner)
        } else if (typed !== '') {
            setAnswer('asked')
        }
    }
    const choose = (provider: KeyProvider) => {
        setAnswer(provider)

        if (provider.more === undefined) {
            give(provider)
        }
    }

    return { key, write, owner, fields, fill, send, isAsking, choose, check, connectAnyway, reset }
}
