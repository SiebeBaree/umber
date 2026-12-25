/* eslint-disable import/max-dependencies -- Nesting every provider in one place is what this file is for. */
import type { ReactNode } from 'react'

import { DraftProvider } from './features/create/draft-context'
import { GalleryProvider } from './features/gallery/gallery-context'
import { GenerationProvider } from './features/generate/generation-context'
import { HostProvider, type Host } from './features/host/host-context'
import { KeysProvider } from './features/keys/keys-context'
import type { KeyVault } from './features/keys/vault'
import { LaunchKitProvider } from './features/launch-kit/kit-context'
import type { McpBridge } from './features/mcp/contract'
import { McpProvider } from './features/mcp/mcp-context'
import { NotificationsProvider } from './features/notifications/notifications-context'
import { ProfileProvider } from './features/profile/profile-context'
import { TemplatesProvider } from './features/templates/templates-context'
import type { UpdateChecker } from './features/updates/checker'
import { UpdatesProvider } from './features/updates/updates-context'
import { ViewerProvider } from './features/viewer/viewer-context'

/** A browser preview: nothing beyond the page. */
const NO_HOST: Host = {}

/**
 * Everything the app reads from context, in the one order it can be built in.
 *
 * Nesting is the point of this file, so it is worth stating: the host comes first
 * because anything may ask it for something, keys come next because a run needs one, notifications wrap generation because a run that
 * fails has nowhere else to say so, Templates and the launch kit sit inside
 * generation because their pictures render there and inside the gallery because
 * they can be deleted from it, and the viewer sits innermost because only pages
 * open it.
 */
export function AppProviders({
    children,
    host,
    mcp,
    updates,
    vault,
}: {
    readonly host: Host | undefined
    readonly mcp: McpBridge | undefined
    readonly children: ReactNode
    readonly updates: UpdateChecker | undefined
    readonly vault: KeyVault | undefined
}) {
    return (
        <HostProvider value={host ?? NO_HOST}>
            <KeysProvider vault={vault}>
                <ProfileProvider>
                    <NotificationsProvider>
                        <GenerationProvider>
                            <DraftProvider>
                                <GalleryProvider>
                                    <TemplatesProvider>
                                        <LaunchKitProvider>
                                            <McpProvider bridge={mcp}>
                                                <UpdatesProvider checker={updates}>
                                                    <ViewerProvider>{children}</ViewerProvider>
                                                </UpdatesProvider>
                                            </McpProvider>
                                        </LaunchKitProvider>
                                    </TemplatesProvider>
                                </GalleryProvider>
                            </DraftProvider>
                        </GenerationProvider>
                    </NotificationsProvider>
                </ProfileProvider>
            </KeysProvider>
        </HostProvider>
    )
}
