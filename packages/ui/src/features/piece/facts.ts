import { costLabel } from '../gallery/cost-label'
import type { Creation } from '../gallery/records'
import { sellerName } from '../keys/key-providers'

interface Fact {
    readonly label: string
    readonly value: string
}

/** "1K, 3:2, high", or "1080p, 16:9, 5 s" for a clip. */
function sizeOf({ durationSeconds, quality, ratio, resolution }: Creation): string {
    const length = durationSeconds === undefined ? undefined : `${durationSeconds} s`

    return [resolution, ratio, quality, length].filter(Boolean).join(', ')
}

/** What is known about how a picture was made. An older one cannot answer everything, and leaves that out. */
export function factsOf(creation: Creation): readonly Fact[] {
    const { generationMs, via } = creation
    const facts = {
        Price: costLabel(creation),
        Time: generationMs === undefined ? null : `${Math.round(generationMs / 1000)} s`,
        Size: sizeOf(creation),
        Key: sellerName(via),
    }

    return Object.entries(facts).flatMap(([label, value]) =>
        value == null ? [] : { label, value },
    )
}
