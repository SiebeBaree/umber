import { ChevronDown } from 'lucide-react'

import { Button, LinkButton } from '../../components/ui/button'
import { Reveal } from '../../components/ui/reveal'
import { cn } from '../../lib/cn'
import { ProviderMark } from '../create/catalog/provider-mark'
import { useHost } from '../host/host-context'
import { CheckLine } from '../keys/check-line'
import type { KeyProvider } from '../keys/key-providers'
import type { OnSaved } from '../keys/use-connect-check'
import { useOpenRouterSignIn } from '../keys/use-openrouter-sign-in'
import { ROW, ROW_BUTTON } from './rows'

/** What to do at a company before there is a key to paste. */
function Steps({ consoleUrl, name, note, setup }: KeyProvider) {
    return (
        <div className="flex items-end justify-between gap-8 pb-4 ps-8">
            <div className="max-w-[54ch]">
                <ol className="list-decimal space-y-1.5 ps-5 marker:text-soft">
                    {setup === undefined ? <li>Create an API key</li> : null}
                    {setup?.map(({ detail, title }) => (
                        <li key={title}>
                            {title}. <span className="text-soft">{detail}</span>
                        </li>
                    ))}
                    <li>Paste the key above</li>
                </ol>
                {note === undefined ? null : <p className="pt-2.5 text-soft">{note}</p>}
            </div>
            <LinkButton href={consoleUrl}>Open {name}</LinkButton>
        </div>
    )
}

/** OpenRouter hands out a key by itself, to whoever signs in there. */
function OpenRouterSignIn({ onSaved }: { readonly onSaved: OnSaved }) {
    const { cancel, check, connectAnyway, isWaiting, signIn } = useOpenRouterSignIn(onSaved)

    return (
        <div className="flex items-end justify-between gap-8 pb-4 ps-8">
            <div>
                <p className="max-w-[54ch]">
                    {isWaiting
                        ? 'Waiting for OpenRouter in your browser'
                        : 'Sign in there and Umber gets its own key. You pay from the credit on your OpenRouter account.'}
                </p>
                <CheckLine check={check} connectAnyway={connectAnyway} />
            </div>
            {isWaiting ? (
                <Button onClick={cancel}>Cancel</Button>
            ) : (
                <Button look="accent" onClick={() => void signIn()}>
                    Continue with OpenRouter
                </Button>
            )}
        </div>
    )
}

interface MakerProps {
    readonly provider: KeyProvider
    readonly isOpen: boolean
    readonly onToggle: () => void
    readonly onSaved: OnSaved
}

/** A company without a key yet. It opens to say how to get one. */
export function Maker({ isOpen, onSaved, onToggle, provider }: MakerProps) {
    const { signInToOpenRouter } = useHost()
    const { id, name, unlocks } = provider

    return (
        <div className="border-b border-line">
            <button
                aria-expanded={isOpen}
                className={cn(ROW, ROW_BUTTON, 'group')}
                onClick={onToggle}
                type="button"
            >
                <ProviderMark className="size-5" provider={id} />
                <span className="shrink-0 font-semibold">{name}</span>
                <span className="truncate text-soft group-hover:text-ink">{unlocks}</span>
                <ChevronDown
                    aria-hidden
                    className={cn(
                        'ms-auto text-soft transition-[rotate] duration-400 ease-settle',
                        isOpen && 'rotate-180',
                    )}
                    size={17}
                />
            </button>
            <Reveal open={isOpen}>
                {id === 'openrouter' && signInToOpenRouter !== undefined ? (
                    <OpenRouterSignIn onSaved={onSaved} />
                ) : (
                    <Steps {...provider} />
                )}
            </Reveal>
        </div>
    )
}
