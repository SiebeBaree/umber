import { RouterProvider } from '@tanstack/react-router'
import { useState } from 'react'

import { AppProviders } from './app-providers'
import { setTracker } from './features/analytics/track'
import type { Host } from './features/host/host-context'
import type { KeyVault } from './features/keys/vault'
import type { McpBridge } from './features/mcp/contract'
import type { UpdateChecker } from './features/updates/checker'
import { setHttpTransport, type HttpTransport } from './lib/http'
import { createUmberRouter } from './router'

interface AppProps {
    /** What the desktop shell can do beyond a page: the folder, the sign-in, the quit warning. */
    readonly host?: Host | undefined
    readonly mcp?: McpBridge | undefined
    /**
     * Where provider credentials are kept. The desktop shell passes one backed
     * by the OS keychain via `safeStorage`; without one, a `localStorage`
     * fallback keeps the browser preview and tests working.
     */
    readonly vault?: KeyVault | undefined
    /**
     * How provider requests reach the network. The desktop shell passes one
     * that crosses into the main process, where CORS does not apply; without
     * one, plain `fetch` keeps the browser preview and tests working.
     */
    readonly transport?: HttpTransport | undefined
    /**
     * How the app finds out a newer version has been published. Without one it
     * never reports an update, which is right for a browser preview: there is
     * nothing there to install.
     */
    readonly updates?: UpdateChecker | undefined
}

/**
 * The entire Umber application. `@umber/desktop` mounts this component and
 * nothing else, which keeps every product decision inside this package.
 *
 * All props are read once, when the component first mounts: they describe the
 * host shell, which cannot change while the app is running.
 */
export function App({ transport, ...shell }: AppProps) {
    const [router] = useState(createUmberRouter)

    // Installed before anything renders, so the first generation already goes
    // through the shell's network path. Singletons rather than context: they
    // describe the host, which cannot change while the app runs.
    useState(() => {
        setHttpTransport(transport)
        setTracker(shell.host?.analytics?.track)

        return null
    })

    return (
        <AppProviders {...shell}>
            <RouterProvider router={router} />
        </AppProviders>
    )
}
