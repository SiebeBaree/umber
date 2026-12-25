import { useCallback, useEffect, useState } from 'react'

import type { AgentApp } from './contract'
import { useMcp } from './mcp-context'

/** The agent apps on this computer, and the way to add Umber to one of them. */
export function useAgentApps() {
    const { bridge } = useMcp()
    const [apps, setApps] = useState<readonly AgentApp[]>([])
    const [connecting, setConnecting] = useState<AgentApp['id'] | null>(null)
    const [failed, setFailed] = useState<AgentApp['id'] | null>(null)

    useEffect(() => {
        let active = true
        const load = async () => {
            // Without the list there is still the setup text for every app.
            const next = await bridge?.apps().catch(() => [])
            if (active && next !== undefined) setApps(next)
        }

        void load()

        return () => {
            active = false
        }
    }, [bridge])

    const connect = useCallback(
        (id: AgentApp['id']) => {
            setConnecting(id)
            setFailed(null)
            void bridge
                ?.connect(id)
                .then(setApps)
                .catch(() => setFailed(id))
                .finally(() => setConnecting(null))
        },
        [bridge],
    )

    return { apps, connect, connecting, failed }
}
