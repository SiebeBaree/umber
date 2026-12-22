import { useEffect, useState } from 'react'

import { countCreations } from '../gallery/creations-db'
import { useGeneration } from '../generate/generation-context'

/**
 * How many creations this app ever kept, trash included, recounted as runs
 * land. Null until the store has answered, or when it cannot: whatever is meant
 * for a first visit then stays away.
 */
export function useCreationCount(): number | null {
    const { completions } = useGeneration()
    const [count, setCount] = useState<number | null>(null)

    useEffect(() => {
        let cancelled = false

        const load = async () => {
            const counted = await countCreations().catch(() => null)

            if (!cancelled) {
                setCount(counted)
            }
        }

        void load()

        return () => {
            cancelled = true
        }
    }, [completions])

    return count
}
