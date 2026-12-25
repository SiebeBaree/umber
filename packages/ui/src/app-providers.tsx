import type { ReactNode } from 'react'

import { GalleryProvider } from './features/gallery/gallery-context'
import { GenerationProvider } from './features/generate/generation-context'
import { HostProvider, type Host } from './features/host/host-context'
import { KeysProvider } from './features/keys/keys-context'
import type { KeyVault } from './features/keys/vault'
import type { McpBridge } from './features/mcp/contract'
import { McpProvider } from './features/mcp/mcp-context'
import { NotificationsProvider } from './features/notifications/notifications-context'
import type { UpdateChecker } from './features/updates/checker'
import { UpdatesProvider } from './features/updates/updates-context'

/** A browser preview: nothing beyond the page. */
const NO_HOST: Host = {}

interface AppProvidersProps {
    readonly children: ReactNode
    readonly host?: Host | undefined
    readonly mcp?: McpBridge | undefined
    readonly updates?: UpdateChecker | undefined
    readonly vault?: KeyVault | undefined
}

/**
 * Everything the app reads from context and that outlives a page, in the one
 * order it can be built in. The host comes first because anything may ask it for
 * something. Keys come next because a run needs one. Notifications wrap
 * generation because a run that fails has nowhere else to say so, and the gallery
 * sits inside generation because it shows what was just made.
 */
export function AppProviders({ children, host, mcp, updates, vault }: AppProvidersProps) {
    return (
        <HostProvider value={host ?? NO_HOST}>
            <KeysProvider vault={vault}>
                <NotificationsProvider>
                    <GenerationProvider>
                        <GalleryProvider>
                            <McpProvider bridge={mcp}>
                                <UpdatesProvider checker={updates}>{children}</UpdatesProvider>
                            </McpProvider>
                        </GalleryProvider>
                    </GenerationProvider>
                </NotificationsProvider>
            </KeysProvider>
        </HostProvider>
    )
}
