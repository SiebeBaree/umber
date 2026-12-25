import { useState } from 'react'

import { API_KEY, type CredentialField, type KeyProvider } from './key-providers'
import { useConnectCheck, type OnSaved } from './use-connect-check'

type Values = Readonly<Record<string, string>>

/** What a field holds before anyone touched it: a choice stands on its first option. */
function valueOf(field: CredentialField, values: Values): string {
    return values[field.id] ?? (field.kind === 'choice' ? field.options[0].value : '')
}

/** The key of one maker, with whatever else that maker wants to know. */
export function useKeyEntry(provider: KeyProvider, onSaved?: OnSaved) {
    const [values, setValues] = useState<Values>({})
    const { check, connect, connectAnyway, fail, reset } = useConnectCheck(onSaved)
    const key = values[API_KEY] ?? ''
    const fields = (provider.more ?? []).map((field) => ({ field, value: valueOf(field, values) }))

    const fill = (id: string, value: string) => {
        setValues((current) => ({ ...current, [id]: value }))
        reset()
    }
    const send = () => {
        const typed = key.trim()

        if (/\s/u.test(typed)) {
            fail('That does not look like a key. Copy it again.')
        } else if (typed !== '') {
            const others = fields.map(({ field, value }) => [field.id, value.trim()])

            void connect(provider, Object.fromEntries([[API_KEY, typed], ...others]))
        }
    }

    return { key, fields, fill, send, check, connectAnyway, reset }
}
