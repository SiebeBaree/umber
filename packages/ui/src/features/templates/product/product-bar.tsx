import { useCallback, useMemo } from 'react'

import { BriefBar } from '../brief-bar'
import { briefStage } from '../brief-set'
import { originalFiles } from '../export-set'
import { PICTURE_MODEL } from '../template-model'
import { useTemplates } from '../templates-context'
import { useBriefStep } from '../use-brief-step'
import { PRODUCT_SHOTS } from './product-shots'

/** Photos of the product, a few words about it and the button that moves the set along. */
export function ProductBar() {
    const { brief, busy, make, set, start } = useTemplates().product

    const files = useCallback(() => Promise.resolve(originalFiles(set?.shots ?? [])), [set])
    const exportAs = useMemo(() => ({ name: 'product-pictures.zip', files }), [files])

    const step = useBriefStep({
        brief,
        busy,
        cards: PRODUCT_SHOTS,
        complete: brief.photos.length > 0,
        exportAs,
        make,
        shown: set?.shots ?? [],
        stage: briefStage(set, brief),
        start,
    })

    return (
        <BriefBar
            brief={brief}
            model={PICTURE_MODEL}
            photosLabel="Add photos of it"
            photosRequired
            placeholder="A green stoneware mug, 300 ml"
            step={step}
            textLabel="What the product is"
        />
    )
}
