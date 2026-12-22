import { useCallback, type RefObject } from 'react'

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu'
import { KEY_PROVIDERS, type KeyProvider } from './key-providers'
import { ProviderMenuItem } from './provider-menu-item'

/** Everyone a key can be from when it does not say. OpenRouter's always do. */
const UNNAMED = KEY_PROVIDERS.filter(({ id }) => id !== 'openrouter')

export interface OwnerMenuProps {
    readonly open: boolean
    readonly onOpenChange: (open: boolean) => void
    readonly onAnswer: (provider: KeyProvider) => void
    /** The field the key is in, which gets the keyboard back. */
    readonly inputRef: RefObject<HTMLInputElement | null>
}

/** Asks whose key this is, for one that does not show it. */
export function OwnerMenu({ inputRef, onAnswer, onOpenChange, open }: OwnerMenuProps) {
    const returnFocus = useCallback(
        (event: Event) => {
            event.preventDefault()
            inputRef.current?.focus()
        },
        [inputRef],
    )

    return (
        <DropdownMenu onOpenChange={onOpenChange} open={open}>
            {/* Only a place for the menu to hang from: sending the key opens it. */}
            <DropdownMenuTrigger asChild>
                <span aria-hidden className="absolute start-0 bottom-0" tabIndex={-1} />
            </DropdownMenuTrigger>
            {/* Short enough to stay under the field and off the rest of the dialog. */}
            <DropdownMenuContent align="start" className="max-h-60" onCloseAutoFocus={returnFocus}>
                <DropdownMenuLabel>Whose key is this?</DropdownMenuLabel>
                {UNNAMED.map((provider) => (
                    <ProviderMenuItem key={provider.id} onSelect={onAnswer} provider={provider} />
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    )
}
