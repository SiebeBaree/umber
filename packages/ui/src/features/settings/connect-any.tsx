import { useCallback } from 'react'

import { Button } from '../../components/ui/button'
import { DialogDescription, DialogTitle } from '../../components/ui/dialog'
import { ProviderMark } from '../create/catalog/provider-mark'
import { GetKeyLink } from './get-key-link'
import type { KeyProvider } from './key-providers'
import { PasteKeyField } from './paste-key-field'
import type { ConnectCheck } from './use-connect-check'
import { useOpenRouterSignIn } from './use-openrouter-sign-in'
import { useSellers, type KeyNeed } from './use-sellers'

export interface ConnectAnyProps extends KeyNeed {
    readonly title: string
    readonly checking: ConnectCheck
    /** Goes on to one company's own form, with the key if there is one already. */
    readonly onMaker: (provider: KeyProvider, pasted?: string) => void
}

/** The first thing the dialog shows: one button, one field, and a link for whoever has neither. */
export function ConnectAny({ checking, model, onMaker, settings, title }: ConnectAnyProps) {
    const { makers, openRouter, sellers, sentence } = useSellers({ model, settings })
    const { signIn, waiting } = useOpenRouterSignIn(checking)

    const start = useCallback(() => void signIn(), [signIn])

    return (
        <>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription className="text-balance">{sentence}</DialogDescription>

            <div className="mt-5 flex flex-col gap-3">
                {openRouter ? (
                    <Button className="h-10 w-full" onClick={start}>
                        <ProviderMark className="size-4" provider="openrouter" />
                        {waiting ? 'Finish in your browser' : 'Continue with OpenRouter'}
                    </Button>
                ) : null}

                <PasteKeyField
                    checking={checking}
                    onNeedsMore={onMaker}
                    placeholder={openRouter ? 'Or paste a key' : 'Paste a key'}
                    sellers={sellers}
                />
            </div>

            <GetKeyLink makers={makers} onMaker={onMaker} />
        </>
    )
}
