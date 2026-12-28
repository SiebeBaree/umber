import { createContext, useContext } from 'react'

import type { AnalyticsBridge } from '../analytics/contract'
import type { LibraryBridge } from '../library/contract'

/**
 * What the desktop shell can do that a page cannot. Every part is optional:
 * the browser preview and the tests have none of it, and the UI leaves out
 * whatever is missing.
 */
export interface Host {
    /** The version of the app that is running. */
    readonly version?: string | undefined
    /** Whether the window's own buttons are painted over the app, as macOS does. */
    readonly overlaidWindowControls?: boolean | undefined
    /** How Umber is used, for its makers. Someone can turn it off. */
    readonly analytics?: AnalyticsBridge | undefined
    /** Copies of every creation in a normal folder. */
    readonly library?: LibraryBridge | undefined
    /**
     * Opens OpenRouter in the browser and resolves with the key it hands back,
     * which the caller saves. Rejects with a sentence to show, after five minutes
     * at the latest. Calling it again starts over and rejects the call before it.
     */
    readonly signInToOpenRouter?: (() => Promise<string>) | undefined
    /**
     * Hears how many runs would be lost by quitting now, so the shell knows when
     * to ask. A run the provider already has is not one of them.
     */
    readonly onRunsAtRisk?: ((count: number) => void) | undefined
}

const HostContext = createContext<Host>({})

export const HostProvider = HostContext.Provider

export function useHost(): Host {
    return useContext(HostContext)
}
