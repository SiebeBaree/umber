import { useEffect, useState } from 'react'

import { BRIEF_MS, useNotifications } from '../notifications/notifications-context'
import type { AgentApp, McpBridge } from './contract'

/** The agent apps on this computer, and the way to add Umber to one or take it out. */
export function useAgentApps(bridge: McpBridge) {
    const { notify } = useNotifications()
    const [apps, setApps] = useState<readonly AgentApp[]>([])
    const [changing, setChanging] = useState<AgentApp['id'] | null>(null)

    useEffect(() => {
        let isCurrent = true

        const load = async () => {
            // Without the list there is still the setup text for every app.
            const found = await bridge.apps().catch(() => [])

            if (isCurrent) {
                setApps(found)
            }
        }

        void load()

        return () => {
            isCurrent = false
        }
    }, [bridge])

    const toggle = async ({ connected, id, name }: AgentApp) => {
        const change = () => (connected ? bridge.disconnect(id) : bridge.connect(id))
        const title = connected
            ? `${name} is disconnected`
            : `${name} can use Umber in new sessions`

        setChanging(id)

        try {
            setApps(await change())
            notify({ title, lifetime: BRIEF_MS })
        } catch {
            notify({
                title: `Umber could not change ${name}`,
                body: 'Copy the setup and paste it into the app instead.',
            })
        }

        setChanging(null)
    }

    return { apps, changing, toggle }
}
