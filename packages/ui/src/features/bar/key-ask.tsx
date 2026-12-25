import { KeyRound } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { Button } from '../../components/ui/button'
import { useOnLeave } from '../../lib/use-on-leave'
import { ProviderMark } from '../create/catalog/provider-mark'
import { CheckLine } from '../keys/check-line'
import type { Ask } from '../keys/key-ask-context'
import { KeyEntry } from '../keys/key-entry'
import type { KeyProvider } from '../keys/key-providers'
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

function OpenRouterWay() {
    const { cancel, check, connectAnyway, isWaiting, signIn } = useOpenRouterSignIn()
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

/** Whose key someone has. */
function Makers({
    makers,
    onPick,
    picked,
}: {
    readonly makers: readonly KeyProvider[]
    readonly picked: KeyProvider | undefined
    readonly onPick: (maker: KeyProvider) => void
}) {
    return (
        <fieldset aria-label="Whose key it is" className="flex flex-wrap gap-1.5 px-2.5 pb-3">
            {makers.map((maker) => (
                <Button
                    aria-pressed={maker === picked}
                    className="aria-pressed:bg-accent-fill aria-pressed:text-accent"
                    key={maker.id}
                    onClick={() => onPick(maker)}
                >
                    <ProviderMark className="size-4" provider={maker.id} />
                    {maker.name}
                </Button>
            ))}
        </fieldset>
    )
}

/** Pasting a key: whose it is first, unless there is only one it can be from. */
function OwnKey({ makers }: { readonly makers: readonly KeyProvider[] }) {
    const go = useGo()
    const [picked, setPicked] = useState(makers.length === 1 ? makers[0] : undefined)

    return (
        <>
            {makers.length === 1 ? null : (
                <Makers makers={makers} onPick={setPicked} picked={picked} />
            )}
            {picked === undefined ? null : (
                <KeyEntry focused key={picked.id} provider={picked} stopsWhenGone />
            )}
            <Button
                className="mt-1 px-2.5"
                look="quiet"
                onClick={() => go.to({ page: 'settings', tab: 'keys' })}
            >
                How do I get a key?
            </Button>
        </>
    )
}

/** Where a key comes from: a sign-in at OpenRouter, or one someone already has. */
export function KeyAsk({ lead, sellers }: Ask) {
    const [isPasting, setPasting] = useState(false)
    const others = sellers.filter(({ id }) => id !== 'openrouter')
    const makers = others.length === 0 ? sellers : others

    return (
        <div
            className="col-span-full row-start-2 translate-y-(--dy) animate-appear border-t border-line px-3 pt-3.5 pb-3"
            data-asking
        >
            <p className="px-2.5 pb-2 text-soft">{lead}</p>
            {others.length < sellers.length ? <OpenRouterWay /> : null}
            {isPasting ? (
                <OwnKey makers={makers} />
            ) : (
                <Way
                    aside={named(makers)}
                    icon={<KeyRound aria-hidden size={20} />}
                    onClick={() => setPasting(true)}
                >
                    Paste a key
                </Way>
            )}
        </div>
    )
}
