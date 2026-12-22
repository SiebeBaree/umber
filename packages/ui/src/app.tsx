import { RouterProvider } from '@tanstack/react-router'
import { useState } from 'react'

import { AppProviders } from './app-providers'
import type { Host } from './features/host/host-context'
import type { KeyVault } from './features/keys/vault'
import type { McpBridge } from './features/mcp/contract'
import type { UpdateChecker } from './features/updates/updates-context'
import { setHttpTransport, type HttpTransport } from './lib/http'
import { createUmberRouter } from './router'

export interface AppProps {
    /** What the desktop shell can do beyond a page: the folder, the sign-in, the quit warning. */
    readonly host?: Host | undefined
    readonly mcp?: McpBridge | undefined
    /**
     * The running build's version, shown at the foot of the settings page. The
     * shell knows it; the UI package has no way to find it out on its own.
     */
    readonly version?: string | undefined
    /**
     * A short line describing the host runtime, shown on the settings page. The
     * shell fills this in with whatever it knows about itself.
     */
    readonly runtime?: string | undefined
    /**
     * Whether the host paints its window controls on top of the app rather than
     * in a title bar of its own — true for macOS, where the header has to leave
     * the traffic lights room.
     */
    readonly overlaidWindowControls?: boolean | undefined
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
export function App({
    host,
    mcp,
    overlaidWindowControls = false,
    runtime,
    transport,
    updates,
    vault,
    version,
}: AppProps) {
    const [router] = useState(() => createUmberRouter({ overlaidWindowControls, runtime, version }))

    // Installed before anything renders, so the first generation already goes
    // through the shell's network path. A singleton rather than context: the
    // transport describes the host, which cannot change while the app runs.
    useState(() => {
        setHttpTransport(transport)

        return null
    })

    return (
        <AppProviders host={host} mcp={mcp} updates={updates} vault={vault}>
            <RouterProvider router={router} />
        </AppProviders>
    )
}
