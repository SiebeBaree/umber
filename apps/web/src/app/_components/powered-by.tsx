import { type LabId, LABS } from '../../lib/catalog'
import { ProviderMark } from './provider-mark'

/*
 * Runway and Ideogram both ask an app that offers their models to say so where
 * it lists them: Runway with a link to its site (terms of use, section 1),
 * Ideogram with its logo and a link to its usage policy (API terms, 2.3.1).
 */
const CREDITS: Readonly<Partial<Record<LabId, string>>> = {
    runway: 'https://runway.com',
    ideogram: 'https://ideogram.ai/legal/usage-policy/',
}

/** The credit a lab's terms ask for, or nothing for the labs that ask for none. */
export function PoweredBy({ lab }: { lab: LabId }) {
    const href = CREDITS[lab]
    if (!href) return null

    return (
        <a
            className="inline-flex items-center gap-1.5 underline-offset-4 hover:underline"
            href={href}
            rel="noopener noreferrer"
            target="_blank"
        >
            <ProviderMark className="size-3.5" provider={lab} />
            Powered by {LABS[lab]}
        </a>
    )
}
