import { KeyRound } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { Button } from '../../components/ui/button'
import { useOnLeave } from '../../lib/use-on-leave'
import { ProviderMark } from '../create/catalog/provider-mark'
import { CheckLine } from '../keys/check-line'
import type { Ask } from '../keys/key-ask-context'
import { KeyEntry } from '../keys/key-entry'
import { aKey } from '../keys/key-owner'
import type { KeyProvider } from '../keys/key-providers'
import type { OnSaved } from '../keys/use-connect-check'
import { useOpenRouterSignIn } from '../keys/use-openrouter-sign-in'
import { useGo } from '../navigation/where'

const LINE = 'flex h-12 w-full items-center gap-3 rounded-tile px-2.5 text-start'

function Way({
    aside,
    children,
    icon,
    onClick,
}: {
    readonly icon: ReactNode
    readonly children: ReactNode
    readonly aside: string
    readonly onClick: () => void
}) {
    return (
        <button className={`press ${LINE} hover:bg-fill`} onClick={onClick} type="button">
            {icon}
            <span className="font-semibold">{children}</span>
            <span className="ms-auto truncate text-soft">{aside}</span>
        </button>
    )
}

function OpenRouterWay({ onSaved }: { readonly onSaved: OnSaved }) {
    const { cancel, check, connectAnyway, isWaiting, signIn } = useOpenRouterSignIn(onSaved)
    useOnLeave(cancel)

    const mark = <ProviderMark className="size-5" provider="openrouter" />

    return (
        <>
            {isWaiting ? (
                <div className={`${LINE} bg-fill pe-1.5`}>
                    {mark}
                    <span className="font-semibold">Waiting for OpenRouter in your browser</span>
                    <Button className="ms-auto" look="quiet" onClick={cancel}>
                        Cancel
                    </Button>
                </div>
            ) : (
                <Way aside="Most models with one key" icon={mark} onClick={() => void signIn()}>
                    Continue with OpenRouter
                </Way>
            )}
            <CheckLine check={check} className="px-2.5" connectAnyway={connectAnyway} />
        </>
    )
}

/** "Google, OpenAI and 10 others", "Kling and Runway", "Recraft". */
function named([first, second, ...others]: readonly KeyProvider[]): string {
    const names = [first, second].flatMap((provider) => provider?.name ?? [])

    if (others.length === 0) {
        return names.join(' and ')
    }

    return `${names.join(', ')} and ${others.length === 1 ? others[0]?.name : `${others.length} others`}`
}

/** Where a key comes from: a sign-in at OpenRouter, or one someone already has. */
export function KeyAsk({ lead, sellers }: Ask) {
    const go = useGo()
    const [isPasting, setPasting] = useState(false)
    const makers = sellers.filter(({ id }) => id !== 'openrouter')

    // A key of someone who sells something else is kept, but does not help here.
    const onSaved: OnSaved = (saved) =>
        sellers.some(({ id }) => id === saved)
            ? null
            : `Umber keeps this key, but here you need ${sellers.map(({ id }) => aKey(id)).join(' or ')}.`

    return (
        <div
            className="col-span-full row-start-2 translate-y-(--dy) animate-appear border-t border-line px-3 pt-3.5 pb-3"
            data-asking
        >
            <p className="px-2.5 pb-2 text-soft">{lead}</p>
            {makers.length < sellers.length ? <OpenRouterWay onSaved={onSaved} /> : null}
            {isPasting ? (
                <>
                    <KeyEntry
                        action="Use this key"
                        className="h-12 rounded-tile bg-fill px-2.5"
                        focused
                        onSaved={onSaved}
                        placeholder="Paste a key"
                        sellers={sellers}
                        stopsWhenGone
                    />
                    <Button
                        className="mt-1 px-2.5"
                        look="quiet"
                        onClick={() => go.to({ page: 'settings', tab: 'keys' })}
                    >
                        How do I get a key?
                    </Button>
                </>
            ) : (
                <Way
                    aside={named(makers.length === 0 ? sellers : makers)}
                    icon={<KeyRound aria-hidden size={20} />}
                    onClick={() => setPasting(true)}
                >
                    Paste a key
                </Way>
            )}
        </div>
    )
}
