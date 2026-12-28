import { useLayoutEffect, useState } from 'react'

import { typeInBar } from '../../lib/type-in-bar'
import { useHeldKey } from '../../lib/use-held-key'
import type { Shortcut } from '../../lib/use-shortcut'
import type { Creation } from '../gallery/records'

const ORIGINAL: Shortcut = { key: 'm' }

/** The version someone only has a look at: the one they point at, or the first one while M is held. */
export function usePeek(creation: Creation, versions: readonly Creation[]) {
    const [peeked, setPeeked] = useState<Creation | null>(null)
    const [original = creation] = versions

    // Whatever someone pointed at, the next picture is the one to look at.
    useLayoutEffect(() => () => setPeeked(null), [creation.id])
    useHeldKey(
        ORIGINAL,
        { onHold: (isHeld) => setPeeked(isHeld ? original : null), onTap: typeInBar },
        original.id !== creation.id,
    )

    return [peeked, setPeeked] as const
}
