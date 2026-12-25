import { cn } from '../../../lib/cn'
import { PROVIDER_LOGOS } from './logos'

/** By any id there is, because stored creations can carry one Umber does not know any more. */
const LOGOS: Readonly<Record<string, { readonly __html: string } | undefined>> = PROVIDER_LOGOS

interface ProviderMarkProps {
    readonly provider: string
    readonly className?: string | undefined
}

/**
 * A vendor's logo, inlined so it paints in `currentColor` and scales with
 * whatever size class the caller passes, see `./logos` for the artwork. Nothing
 * for a company Umber no longer carries, whose older creations are still in the
 * gallery under its id.
 */
export function ProviderMark({ className, provider }: ProviderMarkProps) {
    const logo = LOGOS[provider]

    if (logo === undefined) {
        return null
    }

    return (
        <span
            aria-hidden
            className={cn('inline-flex shrink-0 [&>svg]:size-full', className)}
            // Build-time constants from the logo files, never user input.
            dangerouslySetInnerHTML={logo}
        />
    )
}
