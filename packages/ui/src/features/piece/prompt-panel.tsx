import { Copy } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '../../components/ui/button'
import { PopoverContent } from '../../components/ui/popover'
import { ProviderMark } from '../create/catalog/provider-mark'
import type { Creation } from '../gallery/records'
import { BRIEF_MS, useNotifications } from '../notifications/notifications-context'
import { factsOf } from './facts'

function Fact({ children, label }: { readonly label: string; readonly children: ReactNode }) {
    return (
        <div className="flex min-h-7.5 items-center justify-between gap-6">
            <dt className="text-soft">{label}</dt>
            <dd className="flex min-w-0 items-center gap-2 tabular-nums">{children}</dd>
        </div>
    )
}

interface PromptPanelProps {
    readonly creation: Creation
    readonly onClose: () => void
}

/** All of a prompt, however long, with what came of it: the model, the price and the size. Opens from the title of a picture. */
export function PromptPanel({ creation, onClose }: PromptPanelProps) {
    const { modelName, prompt, providerId } = creation
    const { notify } = useNotifications()

    const copy = async () => {
        onClose()

        try {
            await navigator.clipboard.writeText(prompt)
            notify({ title: 'Copied', lifetime: BRIEF_MS })
        } catch {
            notify({ title: 'Umber could not copy the prompt', body: 'Try again.' })
        }
    }

    return (
        <PopoverContent align="start" className="flex w-110 flex-col p-0">
            <p className="scroll-column min-h-0 px-5 pt-4 pb-3 text-prompt wrap-anywhere whitespace-pre-wrap select-text">
                {prompt}
            </p>
            <dl className="shrink-0 border-t border-line px-5 pt-2.5">
                <Fact label="Model">
                    <ProviderMark className="size-4 shrink-0" provider={providerId} />
                    <span className="truncate">{modelName}</span>
                </Fact>
                {factsOf(creation).map(({ label, value }) => (
                    <Fact key={label} label={label}>
                        {value}
                    </Fact>
                ))}
            </dl>
            <Button className="m-2 self-end" look="quiet" onClick={() => void copy()}>
                <Copy aria-hidden size={16} />
                Copy prompt
            </Button>
        </PopoverContent>
    )
}
