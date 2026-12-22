import { ArrowLeft } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { Button } from '../../components/ui/button'
import { DialogDescription, DialogTitle } from '../../components/ui/dialog'
import { ConnectAny } from './connect-any'
import { aKey } from './key-owner'
import type { KeyProvider, KeyProviderId } from './key-providers'
import { MakerKeyForm, type MakerKeyFormProps } from './maker-key-form'
import { useConnectCheck } from './use-connect-check'
import type { KeyNeed } from './use-sellers'

/** The second step: one company, and what its key takes. */
function MakerStep({
    back,
    checking,
    pasted,
    provider,
}: MakerKeyFormProps & { readonly back: () => void }) {
    return (
        <>
            <div className="flex items-center gap-1">
                <Button
                    aria-label="Back"
                    className="-ms-2"
                    onClick={back}
                    size="icon-sm"
                    variant="ghost"
                >
                    <ArrowLeft aria-hidden />
                </Button>
                <DialogTitle>Connect {aKey(provider.id)}</DialogTitle>
            </div>
            <DialogDescription>{provider.note ?? `It runs ${provider.unlocks}.`}</DialogDescription>

            <MakerKeyForm checking={checking} pasted={pasted} provider={provider} />
        </>
    )
}

interface Maker {
    readonly provider: KeyProvider
    readonly pasted: string
}

/**
 * Hands the keyboard to the first field of a step that was just switched to.
 * What had it is gone. The dialog sees to the step it opens with by itself.
 */
function useFieldFocus(step: unknown) {
    const ref = useRef<HTMLDivElement>(null)
    const shown = useRef(step)

    useEffect(() => {
        if (shown.current !== step) {
            shown.current = step
            ref.current?.querySelector('input')?.focus()
        }
    }, [step])

    return ref
}

interface ConnectStepsProps extends KeyNeed {
    readonly title: string
    readonly onSaved: (providerId: KeyProviderId) => string | null
}

/** What one opening of the dialog holds. It starts over with the next. */
export function ConnectSteps({ model, onSaved, settings, title }: ConnectStepsProps) {
    const [maker, setMaker] = useState<Maker | null>(null)
    const checking = useConnectCheck(onSaved)
    const { reset } = checking
    const ref = useFieldFocus(maker)

    // Closing the dialog is calling the check off.
    useEffect(() => reset, [reset])

    const openMaker = useCallback(
        (provider: KeyProvider, pasted = '') => {
            reset()
            setMaker({ provider, pasted })
        },
        [reset],
    )

    const back = useCallback(() => {
        reset()
        setMaker(null)
    }, [reset])

    return (
        <div className="flex min-h-0 flex-col" ref={ref}>
            {maker === null ? (
                <ConnectAny
                    checking={checking}
                    model={model}
                    onMaker={openMaker}
                    settings={settings}
                    title={title}
                />
            ) : (
                <MakerStep back={back} checking={checking} {...maker} />
            )}
        </div>
    )
}
