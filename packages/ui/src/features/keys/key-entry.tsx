import { KeyRound } from 'lucide-react'

import { Button } from '../../components/ui/button'
import { Tabs } from '../../components/ui/tabs'
import { cn } from '../../lib/cn'
import { useOnLeave } from '../../lib/use-on-leave'
import { ProviderMark } from '../create/catalog/provider-mark'
import { CheckLine } from './check-line'
import { KEY_PROVIDERS, type CredentialField, type KeyProvider } from './key-providers'
import { useKeyEntry, type KeyEntryOptions } from './use-key-entry'

/** Whoever it can be from when the key does not say. The first keys of OpenAI did not either. */
const SILENT = KEY_PROVIDERS.filter(
    ({ id, keyStarts }) => keyStarts === undefined || id === 'openai',
)

function WhoseKey({ onAnswer }: { readonly onAnswer: (provider: KeyProvider) => void }) {
    return (
        <fieldset className="mt-2 animate-rise pb-2">
            <legend className="pb-2">Whose key is this?</legend>
            <div className="flex flex-wrap gap-1.5">
                {SILENT.map((provider) => (
                    <Button key={provider.id} onClick={() => onAnswer(provider)}>
                        <ProviderMark className="size-4" provider={provider.id} />
                        {provider.name}
                    </Button>
                ))}
            </div>
        </fieldset>
    )
}

interface MoreProps {
    readonly field: CredentialField
    readonly value: string
    readonly onChange: (value: string) => void
}

/** Something a company wants to know besides the key. */
function More({ field, onChange, value }: MoreProps) {
    const id = `key-${field.id}`

    return (
        <div className="flex min-h-12 animate-rise items-center gap-4">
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

type Entry = ReturnType<typeof useKeyEntry>

/** What comes under the line with the key: whatever is still to be known, and how the check goes. */
function Below({ entry }: { readonly entry: Entry }) {
    return (
        <div className="px-2.5">
            {entry.isAsking ? <WhoseKey onAnswer={entry.choose} /> : null}
            {entry.fields.map(({ field, value }) => (
                <More
                    field={field}
                    key={field.id}
                    onChange={(next) => entry.fill(field.id, next)}
                    value={value}
                />
            ))}
            <CheckLine check={entry.check} connectAnyway={entry.connectAnyway} />
        </div>
    )
}

interface KeyEntryProps extends KeyEntryOptions {
    readonly placeholder: string
    /** What the button says that connects it. */
    readonly action: string
    /** Of the line the key is typed on. */
    readonly className: string
    readonly focused?: boolean
    /** Closing it calls the check off. Otherwise a key that was given is still connected. */
    readonly stopsWhenGone?: boolean
}

/** Where a key is pasted. It sees whose it is, and asks only what it cannot see. */
export function KeyEntry(props: KeyEntryProps) {
    const { action, className, focused, placeholder, stopsWhenGone, ...options } = props
    const entry = useKeyEntry(options)
    const { key, owner, reset, send, write } = entry
    const isChecking = entry.check.phase === 'checking'

    useOnLeave(() => {
        if (stopsWhenGone === true) {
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
            <div className={cn('flex items-center gap-3', className)}>
                {owner === undefined ? (
                    <KeyRound aria-hidden className="text-soft" size={19} />
                ) : (
                    <ProviderMark className="size-4.75" provider={owner.id} />
                )}
                <input
                    aria-label={placeholder}
                    autoComplete="off"
                    // Someone just asked for this very field.
                    // oxlint-disable-next-line jsx-a11y/no-autofocus
                    autoFocus={focused}
                    className="h-full min-w-0 flex-1 text-prompt"
                    onChange={({ target }) => write(target.value)}
                    placeholder={placeholder}
                    readOnly={isChecking}
                    spellCheck={false}
                    type="password"
                    value={key}
                />
                {owner === undefined ? null : <span className="text-soft">{owner.name}</span>}
                {key.trim() === '' ? null : (
                    <Button disabled={isChecking} look="accent" type="submit">
                        {action}
                    </Button>
                )}
            </div>
            <Below entry={entry} />
        </form>
    )
}
