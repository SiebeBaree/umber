import { useCallback, useState, type FormEvent } from 'react'

import { Button } from '../../components/ui/button'
import { CheckLine } from './check-line'
import { CredentialFieldControl } from './credential-fields'
import type { KeyProvider } from './key-providers'
import { SetupSteps } from './setup-steps'
import type { ConnectCheck } from './use-connect-check'

/** The key as already pasted, and every choice on its first option. */
function initialValues({ fields }: KeyProvider, pasted: string): Readonly<Record<string, string>> {
    return Object.fromEntries(
        fields.map((field, index) => [
            field.id,
            field.kind === 'choice' ? field.options[0].value : index === 0 ? pasted : '',
        ]),
    )
}

export interface MakerKeyFormProps {
    readonly provider: KeyProvider
    /** A key that was pasted before it turned out this company needs more than that. */
    readonly pasted: string
    readonly checking: ConnectCheck
}

/** What is filled in, and sending it once nothing is missing. */
function useFields({ checking, pasted, provider }: MakerKeyFormProps) {
    const [values, setValues] = useState(() => initialValues(provider, pasted))
    const { connect, reset } = checking

    const setValue = useCallback(
        (id: string, value: string) => {
            setValues((current) => ({ ...current, [id]: value }))
            reset()
        },
        [reset],
    )

    const complete = provider.fields.every(
        (field) => field.optional === true || (values[field.id] ?? '').trim() !== '',
    )

    const submit = useCallback(
        (event: FormEvent) => {
            event.preventDefault()

            if (complete) {
                void connect(
                    provider,
                    Object.fromEntries(
                        Object.entries(values).map(([id, value]) => [id, value.trim()]),
                    ),
                )
            }
        },
        [complete, connect, provider, values],
    )

    return { values, setValue, complete, submit }
}

/** Getting a key from one company: what to do on its site, then exactly the fields it needs. */
export function MakerKeyForm(props: MakerKeyFormProps) {
    const { checking, provider } = props
    const { check, connectAnyway } = checking
    const { complete, setValue, submit, values } = useFields(props)

    return (
        <form className="flex min-h-0 flex-col" onSubmit={submit}>
            <div className="-mx-1 mt-3 min-h-0 overflow-y-auto px-1 pb-1">
                <SetupSteps provider={provider} />

                <div className="mt-3 space-y-4">
                    {provider.fields.map((field) => (
                        <CredentialFieldControl
                            field={field}
                            key={field.id}
                            onValueChange={setValue}
                            value={values[field.id] ?? ''}
                        />
                    ))}
                </div>

                <CheckLine check={check} connectAnyway={connectAnyway} />
            </div>

            <Button
                className="mt-4 w-full"
                disabled={!complete || check.phase === 'checking'}
                type="submit"
            >
                Connect
            </Button>
        </form>
    )
}
