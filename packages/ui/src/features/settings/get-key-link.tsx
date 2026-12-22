import { useCallback } from 'react'

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu'
import { aKey } from './key-owner'
import type { KeyProvider } from './key-providers'
import { ProviderMenuItem } from './provider-menu-item'

const LINK_CLASSES =
    'mt-4 cursor-pointer self-center rounded text-[13px] text-muted outline-none hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

interface GetKeyLinkProps {
    /** Whose key could be fetched, OpenRouter aside. */
    readonly makers: readonly KeyProvider[]
    readonly onMaker: (provider: KeyProvider) => void
}

/** The way to a key for whoever has none yet. */
export function GetKeyLink({ makers, onMaker }: GetKeyLinkProps) {
    const [only, ...others] = makers

    const openOnly = useCallback(() => {
        if (only !== undefined) {
            onMaker(only)
        }
    }, [only, onMaker])

    if (only === undefined) {
        return null
    }

    if (others.length === 0) {
        return (
            <button className={LINK_CLASSES} onClick={openOnly} type="button">
                Get {aKey(only.id)}
            </button>
        )
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button className={LINK_CLASSES} type="button">
                    Get a key
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" className="max-h-60">
                {makers.map((provider) => (
                    <ProviderMenuItem key={provider.id} onSelect={onMaker} provider={provider} />
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    )
}
