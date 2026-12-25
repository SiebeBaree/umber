import { Copy } from 'lucide-react'

import { Button } from '../../components/ui/button'
import { PopoverContent } from '../../components/ui/popover'
import { ProviderMark } from '../create/catalog/provider-mark'
import type { Creation } from '../gallery/records'
import { BRIEF_MS, useNotifications } from '../notifications/notifications-context'

interface PromptPanelProps {
    readonly creation: Creation
    readonly onClose: () => void
}

/** All of a prompt, however long, with the model it was for. Opens from the title of a picture. */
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
            <div className="flex shrink-0 items-center gap-2 pe-2 pb-2 ps-5 text-soft">
                <ProviderMark className="size-4" provider={providerId} />
                <span className="truncate">{modelName}</span>
                <Button className="ms-auto" look="quiet" onClick={() => void copy()}>
                    <Copy aria-hidden size={16} />
                    Copy
                </Button>
            </div>
        </PopoverContent>
    )
}
