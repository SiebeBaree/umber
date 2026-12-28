import { ChevronDown } from 'lucide-react'
import { useEffect, useRef } from 'react'

import { Button, LinkButton } from '../../components/ui/button'
import { Reveal } from '../../components/ui/reveal'
import { cn } from '../../lib/cn'
import { ProviderMark } from '../create/catalog/provider-mark'
import { useHost } from '../host/host-context'
import { CheckLine } from '../keys/check-line'
import { KeyEntry } from '../keys/key-entry'
import type { KeyProvider } from '../keys/key-providers'
import type { OnSaved } from '../keys/use-connect-check'
import { useOpenRouterSignIn } from '../keys/use-openrouter-sign-in'
import { ROW, ROW_BUTTON } from './rows'

/** What to do at a company before there is a key to paste. */
function Steps({ consoleUrl, freeCredit, name, note, setup }: KeyProvider) {
    return (
        <div className="flex items-start justify-between gap-8">
            <div className="max-w-[54ch]">
                <ol className="list-decimal space-y-1.5 ps-5 marker:text-soft">
                    {setup === undefined ? <li>Create an API key</li> : null}
                    {setup?.map(({ detail, title }) => (
                        <li key={title}>
                            {title}. <span className="text-soft">{detail}</span>
                        </li>
                    ))}
                </ol>
                {note === undefined ? null : <p className="pt-2.5 text-soft">{note}</p>}
                {freeCredit === undefined ? null : (
                    <p className="pt-2.5">
                        {freeCredit.words}{' '}
                        <a
                            className="rounded-tick font-semibold text-accent hover:text-accent-strong"
                            href={freeCredit.url}
                            rel="noreferrer"
                            target="_blank"
                        >
                            How to claim it
                        </a>
                    </p>
                )}
            </div>
            <LinkButton href={consoleUrl}>Open {name}</LinkButton>
        </div>
    )
}

/** OpenRouter hands out a key by itself, to whoever signs in there. */
function OpenRouterSignIn({ onSaved }: { readonly onSaved: OnSaved }) {
    const { cancel, check, connectAnyway, isWaiting, signIn } = useOpenRouterSignIn(onSaved)

    return (
        <div className="flex items-start justify-between gap-8">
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

/** Scrolls along with a row that opens, so the end of it stays in sight while it grows. */
function useKeptInSight(isOpen: boolean) {
    const row = useRef<HTMLDivElement>(null)

    useEffect(() => {
        const { current } = row

        if (!isOpen || current === null) {
            return
        }

        const observer = new ResizeObserver(() => current.scrollIntoView({ block: 'nearest' }))
        observer.observe(current)

        return () => observer.disconnect()
    }, [isOpen])

    return row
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
    const row = useKeptInSight(isOpen)

    return (
        <div className="scroll-mb-6 border-b border-line" ref={row}>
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
                        'ms-auto text-soft transition-[rotate] duration-300 ease-settle',
                        isOpen && 'rotate-180',
                    )}
                    size={17}
                />
            </button>
            <Reveal open={isOpen}>
                <div className="flex flex-col gap-3.5 pt-1 pb-4 ps-8">
                    {id === 'openrouter' && signInToOpenRouter !== undefined ? (
                        <OpenRouterSignIn onSaved={onSaved} />
                    ) : (
                        <Steps {...provider} />
                    )}
                    <KeyEntry onSaved={onSaved} provider={provider} />
                </div>
            </Reveal>
        </div>
    )
}
