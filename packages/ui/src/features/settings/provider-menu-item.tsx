import { useCallback } from 'react'

import { DropdownMenuItem } from '../../components/ui/dropdown-menu'
import { ProviderMark } from '../create/catalog/provider-mark'
import type { KeyProvider } from './key-providers'

export interface ProviderMenuItemProps {
    readonly provider: KeyProvider
    readonly onSelect: (provider: KeyProvider) => void
}

/** One company to pick in a menu, for whose key it is or whose key to get. */
export function ProviderMenuItem({ onSelect, provider }: ProviderMenuItemProps) {
    const select = useCallback(() => {
        onSelect(provider)
    }, [onSelect, provider])

    return (
        <DropdownMenuItem onSelect={select}>
            <ProviderMark className="size-4 text-muted" provider={provider.id} />
            {provider.name}
        </DropdownMenuItem>
    )
}
