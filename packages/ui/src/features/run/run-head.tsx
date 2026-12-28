import { Download } from 'lucide-react'

import { Button } from '../../components/ui/button'
import { ProviderMark } from '../create/catalog/provider-mark'
import { costLabel } from '../gallery/cost-label'
import type { Creation } from '../gallery/records'
import type { Slot } from '../gallery/slots'
import { Back, HeadRow } from '../navigation/head-row'
import { usePictureActions } from '../pictures/use-picture-actions'

/** Whose picture is on show, what it cost and how long it took. */
function Shown({ slot: { creation, job } }: { readonly slot: Slot }) {
    const { modelName, providerId } = creation ?? job
    const { generationMs } = creation ?? {}

    return (
        <p className="flex min-w-0 items-center gap-2 px-2">
            <ProviderMark className="size-4 shrink-0" provider={providerId} />
            <span className="truncate font-semibold">{modelName}</span>
            {creation === undefined ? null : (
                <span className="shrink-0 text-soft tabular-nums">{costLabel(creation)}</span>
            )}
            {generationMs === undefined ? null : (
                <span className="shrink-0 text-soft tabular-nums">
                    {Math.round(generationMs / 1000)} s
                </span>
            )}
        </p>
    )
}

interface RunHeadProps {
    readonly made: readonly Creation[]
    /** The picture of a comparison that is on show. */
    readonly shown: Slot | undefined
}

export function RunHead({ made, shown }: RunHeadProps) {
    const { save } = usePictureActions()

    return (
        <HeadRow>
            <Back />
            {shown === undefined ? null : <Shown slot={shown} />}
            {made.length > 1 ? (
                <Button className="ms-auto" look="quiet" onClick={() => void save(made)}>
                    <Download aria-hidden size={17} />
                    Save all
                </Button>
            ) : null}
        </HeadRow>
    )
}
