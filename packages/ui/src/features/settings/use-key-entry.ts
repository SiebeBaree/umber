import { useCallback, useState, type ChangeEvent, type ClipboardEvent, type FormEvent } from 'react'

import { keyOwner } from './key-owner'
import type { KeyProvider } from './key-providers'
import type { ConnectCheck } from './use-connect-check'

export interface KeyEntryProps {
    /** Everyone whose key would do. */
    readonly sellers: readonly KeyProvider[]
    readonly checking: ConnectCheck
    /** Whoever this key is from needs more than the key. */
    readonly onNeedsMore: (provider: KeyProvider, key: string) => void
}

/** Connects a key once it is known whose it is, or moves on when that company wants more. */
function useGive({ checking, onNeedsMore }: Pick<KeyEntryProps, 'checking' | 'onNeedsMore'>) {
    const { connect } = checking

    return useCallback(
        (provider: KeyProvider, key: string) => {
            if (provider.fields.length > 1) {
                onNeedsMore(provider, key)
            } else {
                void connect(provider, { [provider.fields[0].id]: key })
            }
        },
        [connect, onNeedsMore],
    )
}

type Give = ReturnType<typeof useGive>

/** Pasting a key that says whose it is needs no second step. */
function usePaste(value: string, setValue: (value: string) => void, give: Give) {
    return useCallback(
        (event: ClipboardEvent<HTMLInputElement>) => {
            const key = event.clipboardData.getData('text').trim()
            const owner = value === '' ? keyOwner(key, []) : undefined

            if (owner !== undefined) {
                event.preventDefault()
                setValue(key)
                give(owner, key)
            }
        },
        [give, setValue, value],
    )
}

/** The key as typed, and whose it is. */
export function useKeyEntry({ checking, onNeedsMore, sellers }: KeyEntryProps) {
    const { fail, reset } = checking
    const give = useGive({ checking, onNeedsMore })
    const [value, setValue] = useState('')
    const [asking, setAsking] = useState(false)

    const change = useCallback(
        (event: ChangeEvent<HTMLInputElement>) => {
            setValue(event.target.value)
            reset()
        },
        [reset],
    )

    const submit = useCallback(
        (event: FormEvent) => {
            event.preventDefault()

            const key = value.trim()
            const owner = keyOwner(key, sellers)

            if (key === '') {
                return
            }

            if (/\s/u.test(key)) {
                fail('That does not look like a key. Copy it again.')
            } else if (owner === undefined) {
                setAsking(true)
            } else {
                give(owner, key)
            }
        },
        [fail, give, sellers, value],
    )

    const paste = usePaste(value, setValue, give)

    const answer = useCallback(
        (provider: KeyProvider) => {
            give(provider, value.trim())
        },
        [give, value],
    )

    return { value, change, submit, paste, answer, asking, setAsking }
}
