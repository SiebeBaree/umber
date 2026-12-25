import { useEffect, useState } from 'react'

import { listUsage, onCreationsChange } from '../gallery/creations-db'
import type { UsageRecord } from '../gallery/records'

/** Everything that was ever made, read again after every change. Null until it is in. */
export function useUsage() {
    const [records, setRecords] = useState<readonly UsageRecord[] | null>(null)
    const [isFailed, setFailed] = useState(false)

    useEffect(() => {
        let isCurrent = true

        const load = async () => {
            try {
                const found = await listUsage()

                if (isCurrent) {
                    setRecords(found)
                    setFailed(false)
                }
            } catch {
                if (isCurrent) {
                    setFailed(true)
                }
            }
        }

        void load()
        const stop = onCreationsChange(() => void load())

        return () => {
            isCurrent = false
            stop()
        }
    }, [])

    return { isFailed, records }
}
