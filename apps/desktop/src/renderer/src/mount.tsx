import { App, type Host, type HttpTransport, type KeyVault } from '@umber/ui'
import { StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import type { UmberBridge } from '../../shared/bridge'
import { describeRuntime } from './runtime'

import './styles.css'

/**
 * The preload bridge's vault, spoken in the UI package's terms. The two
 * interfaces match by construction; the adapter exists so `@umber/ui` never
 * has to know Electron IPC is behind it.
 */
function toKeyVault(bridge: UmberBridge): KeyVault {
    return {
        list: () => bridge.vault.list(),
        save: (entry) => bridge.vault.save(entry),
        remove: (providerId) => bridge.vault.remove(providerId),
        credentials: (providerId) => bridge.vault.credentials(providerId),
    }
}

/** Provider requests, routed through the main process where CORS cannot bite. */
function toTransport(bridge: UmberBridge): HttpTransport {
    return (request) => bridge.net.fetch(request)
}

/** What the shell adds to the page: the folder, the sign-in and the question before quitting. */
function toHost(bridge: UmberBridge): Host {
    return {
        library: bridge.library,
        signInToOpenRouter: async () => {
            const result = await bridge.signInToOpenRouter()
            if ('error' in result) {
                throw new Error(result.error)
            }

            return result.key
        },
        onRunsAtRisk: (count) => {
            bridge.reportRunsAtRisk(count)
        },
    }
}

/**
 * Mounts the shared UI into `container`. Kept separate from `main.tsx` so the
 * wiring can be exercised in tests without an Electron window.
 */
export function mount(container: HTMLElement): Root {
    const root = createRoot(container)

    root.render(
        <StrictMode>
            <App
                host={window.umber === undefined ? undefined : toHost(window.umber)}
                mcp={window.umber?.mcp}
                overlaidWindowControls={window.umber?.os === 'macos'}
                runtime={describeRuntime(window.umber)}
                transport={window.umber === undefined ? undefined : toTransport(window.umber)}
                updates={window.umber?.updates}
                vault={window.umber === undefined ? undefined : toKeyVault(window.umber)}
                version={window.umber?.versions.app}
            />
        </StrictMode>,
    )

    return root
}
