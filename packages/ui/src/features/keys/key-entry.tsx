import { Button } from '../../components/ui/button'
import { Tabs } from '../../components/ui/tabs'
import { useOnLeave } from '../../lib/use-on-leave'
import { ProviderMark } from '../create/catalog/provider-mark'
import { CheckLine } from './check-line'
import { API_KEY, type CredentialField, type KeyProvider } from './key-providers'
import type { OnSaved } from './use-connect-check'
import { useKeyEntry } from './use-key-entry'

interface MoreProps {
    readonly field: CredentialField
    readonly value: string
    readonly onChange: (value: string) => void
}

/** Something a company wants to know besides the key. */
function More({ field, onChange, value }: MoreProps) {
    const id = `key-${field.id}`

    return (
        <div className="flex min-h-12 items-center gap-4 ps-2.5">
            <label className="flex-1" htmlFor={id}>
                {field.label}
                {field.hint === undefined ? null : (
                    <span className="block text-small text-soft">{field.hint}</span>
                )}
            </label>
            {field.kind === 'choice' ? (
                <Tabs label={field.label} onChange={onChange} tabs={field.options} value={value} />
            ) : (
                <input
                    autoComplete="off"
                    className="h-9 w-64 rounded-control bg-fill px-3"
                    id={id}
                    onChange={({ target }) => onChange(target.value)}
                    placeholder={field.placeholder}
                    spellCheck={false}
                    value={value}
                />
            )}
        </div>
    )
}

interface KeyFieldProps {
    readonly provider: KeyProvider
    readonly value: string
    readonly onChange: (value: string) => void
    readonly focused?: boolean | undefined
    readonly isChecking: boolean
}

/** The key itself, with the button that connects it once there is something to connect. */
function KeyField({ focused, isChecking, onChange, provider, value }: KeyFieldProps) {
    const placeholder = `Paste your ${provider.name} key`

    return (
        <div className="flex h-12 items-center gap-3 rounded-tile bg-fill pe-1.75 ps-2.5">
            <ProviderMark className="size-5" provider={provider.id} />
            <input
                aria-label={placeholder}
                autoComplete="off"
                // Someone just asked for this very field.
                // oxlint-disable-next-line jsx-a11y/no-autofocus
                autoFocus={focused}
                className="h-full min-w-0 flex-1 text-prompt"
                onChange={({ target }) => onChange(target.value)}
                placeholder={placeholder}
                readOnly={isChecking}
                spellCheck={false}
                type="password"
                value={value}
            />
            {value.trim() === '' ? null : (
                <Button disabled={isChecking} look="accent" type="submit">
                    Connect
                </Button>
            )}
        </div>
    )
}

interface KeyEntryProps {
    readonly provider: KeyProvider
    readonly onSaved?: OnSaved
    readonly focused?: boolean
    /** Closing it calls the check off. Otherwise a key that was given is still connected. */
    readonly stopsWhenGone?: boolean
}

/** Where the key of a maker is pasted. */
export function KeyEntry({ focused, onSaved, provider, stopsWhenGone = false }: KeyEntryProps) {
    const entry = useKeyEntry(provider, onSaved)
    const { check, connectAnyway, fields, fill, key, reset, send } = entry

    useOnLeave(() => {
        if (stopsWhenGone) {
            reset()
        }
    })

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault()
                send()
            }}
        >
            <KeyField
                focused={focused}
                isChecking={check.phase === 'checking'}
                onChange={(next) => fill(API_KEY, next)}
                provider={provider}
                value={key}
            />
            {fields.map(({ field, value }) => (
                <More
                    field={field}
                    key={field.id}
                    onChange={(next) => fill(field.id, next)}
                    value={value}
                />
            ))}
            <CheckLine check={check} className="px-2.5" connectAnyway={connectAnyway} />
        </form>
    )
}
