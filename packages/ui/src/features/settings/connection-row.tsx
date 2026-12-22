import { Trash2 } from 'lucide-react'
import { useCallback } from 'react'

import { Button } from '../../components/ui/button'
import { Tooltip } from '../../components/ui/tooltip'
import { ProviderMark } from '../create/catalog/provider-mark'
import type { RemoveKeyTarget } from './remove-key-dialog'

export interface ConnectionRowProps extends RemoveKeyTarget {
    /** Asks for this key to go; the section puts the question up first. */
    readonly onRemove: (target: RemoveKeyTarget) => void
}

/** One connected key: whose it is, how it ends, and the way to drop it. */
export function ConnectionRow({ connection, onRemove, provider }: ConnectionRowProps) {
    const remove = useCallback(() => {
        onRemove({ provider, connection })
    }, [provider, connection, onRemove])

    return (
        <li className="group flex h-11 items-center gap-3 text-sm">
            <ProviderMark className="size-4 text-muted" provider={provider.id} />
            <span>{provider.name}</span>
            <span className="ms-auto text-[13px] text-muted tabular-nums">
                ····{connection.keyTail}
            </span>

            <Tooltip label="Remove">
                <Button
                    aria-label={`Remove your ${provider.name} key`}
                    className="-me-2 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                    onClick={remove}
                    size="icon-sm"
                    variant="ghost"
                >
                    <Trash2 aria-hidden className="!size-4" />
                </Button>
            </Tooltip>
        </li>
    )
}
