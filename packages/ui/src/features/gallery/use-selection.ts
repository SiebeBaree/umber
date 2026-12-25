import { useState } from 'react'

import { EMPTY_SELECTION, extendSelection, selectEvery, toggleSelection } from './selection'

export interface Selection {
    /** The selected ones, in the order they are shown. */
    readonly ids: readonly string[]
    readonly has: (id: string) => boolean
    readonly toggle: (id: string) => void
    /** Everything from the last one touched up to this one. */
    readonly extend: (id: string) => void
    readonly replace: (ids: Iterable<string>) => void
    readonly selectAll: () => void
    readonly clear: () => void
}

/** Which creations are selected. One that is not shown any more does not count. */
export function useSelection(shown: readonly string[]): Selection {
    const [state, setState] = useState(EMPTY_SELECTION)

    return {
        ids: shown.filter((id) => state.selected.has(id)),
        has: (id) => state.selected.has(id),
        toggle: (id) => setState((current) => toggleSelection(current, id)),
        extend: (id) => setState((current) => extendSelection(current, shown, id)),
        // What was swept has no single last one touched.
        replace: (ids) => setState({ selected: new Set(ids), anchorId: null }),
        selectAll: () => setState(selectEvery(shown)),
        clear: () => setState(EMPTY_SELECTION),
    }
}
