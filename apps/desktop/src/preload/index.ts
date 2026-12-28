import type { AnalyticsEvent } from '@umber/ui/analytics'
import type { LibraryFile } from '@umber/ui/library'
import type { McpRequest, McpStatus } from '@umber/ui/mcp'
import type { UpdateStatus } from '@umber/ui/updates'
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'

import {
    ANALYTICS_CHANNELS,
    BRIDGE_KEY,
    LIBRARY_CHANNELS,
    NET_CHANNEL,
    OPENROUTER_CHANNEL,
    readAppVersionArgument,
    RUNS_AT_RISK_CHANNEL,
    toOperatingSystem,
    UPDATE_CHANNELS,
    VAULT_CHANNELS,
    type NetRequestDto,
    type UmberBridge,
    type VaultSaveDto,
} from '../shared/bridge'
import { MCP_CHANNELS } from '../shared/mcp'

/**
 * The renderer is sandboxed and context-isolated, so this is the only channel
 * through which it learns anything about the machine it is running on — and
 * the only road credentials travel between the UI and the main process.
 */
const bridge: UmberBridge = {
    mcp: {
        status: () => ipcRenderer.invoke(MCP_CHANNELS.status),
        update: (patch) => ipcRenderer.invoke(MCP_CHANNELS.update, patch),
        reset: () => ipcRenderer.invoke(MCP_CHANNELS.reset),
        answer: (question, answer) => ipcRenderer.invoke(MCP_CHANNELS.answer, question, answer),
        apps: () => ipcRenderer.invoke(MCP_CHANNELS.apps),
        connect: (app) => ipcRenderer.invoke(MCP_CHANNELS.connect, app),
        disconnect: (app) => ipcRenderer.invoke(MCP_CHANNELS.disconnect, app),
        onStatus: (listener) => {
            const receive = (_event: IpcRendererEvent, status: McpStatus) => listener(status)
            ipcRenderer.on(MCP_CHANNELS.changed, receive)
            return () => {
                ipcRenderer.removeListener(MCP_CHANNELS.changed, receive)
            }
        },
        handle: (handler) => {
            const receive = (_event: IpcRendererEvent, request: McpRequest) => {
                void handler(request)
                    .then(
                        (reply) => ipcRenderer.invoke(MCP_CHANNELS.response, request.id, reply),
                        () =>
                            ipcRenderer.invoke(MCP_CHANNELS.response, request.id, {
                                ok: false,
                                message: null,
                            }),
                    )
                    .catch(() => {
                        /* The renderer or main process is shutting down. */
                    })
            }
            ipcRenderer.on(MCP_CHANNELS.request, receive)
            void ipcRenderer.invoke(MCP_CHANNELS.ready, true).catch(() => {})
            return () => {
                ipcRenderer.removeListener(MCP_CHANNELS.request, receive)
                void ipcRenderer.invoke(MCP_CHANNELS.ready, false).catch(() => {})
            }
        },
    },
    analytics: {
        isOn: () => ipcRenderer.invoke(ANALYTICS_CHANNELS.isOn),
        setOn: (on: boolean) => ipcRenderer.invoke(ANALYTICS_CHANNELS.setOn, on),
        track: (event: AnalyticsEvent) => {
            void ipcRenderer.invoke(ANALYTICS_CHANNELS.track, event).catch(() => {
                /* Counting something never gets in the way of doing it. */
            })
        },
        forget: () => ipcRenderer.invoke(ANALYTICS_CHANNELS.forget),
    },
    library: {
        folder: () => ipcRenderer.invoke(LIBRARY_CHANNELS.folder),
        chooseFolder: () => ipcRenderer.invoke(LIBRARY_CHANNELS.chooseFolder),
        openFolder: () => ipcRenderer.invoke(LIBRARY_CHANNELS.openFolder),
        missing: (ids: readonly string[]) => ipcRenderer.invoke(LIBRARY_CHANNELS.missing, ids),
        save: (file: LibraryFile) => ipcRenderer.invoke(LIBRARY_CHANNELS.save, file),
        trash: (ids: readonly string[]) => ipcRenderer.invoke(LIBRARY_CHANNELS.trash, ids),
        trashAll: () => ipcRenderer.invoke(LIBRARY_CHANNELS.trashAll),
        saveAs: (file: LibraryFile) => ipcRenderer.invoke(LIBRARY_CHANNELS.saveAs, file),
        choosePlace: () => ipcRenderer.invoke(LIBRARY_CHANNELS.choosePlace),
        saveCopy: (place: string, file: LibraryFile) =>
            ipcRenderer.invoke(LIBRARY_CHANNELS.saveCopy, place, file),
        showCopy: (place: string) => ipcRenderer.invoke(LIBRARY_CHANNELS.showCopy, place),
    },
    signInToOpenRouter: () => ipcRenderer.invoke(OPENROUTER_CHANNEL),
    reportRunsAtRisk: (count: number) => {
        void ipcRenderer.invoke(RUNS_AT_RISK_CHANNEL, count).catch(() => {
            /* The main process is shutting down. */
        })
    },
    os: toOperatingSystem(process.platform),
    versions: {
        // Absent only if the window was created without the switch, which no
        // code path does; the fallback keeps the settings from reading "undefined".
        app: readAppVersionArgument(process.argv) ?? 'unknown',
    },
    vault: {
        list: () => ipcRenderer.invoke(VAULT_CHANNELS.list),
        save: (entry: VaultSaveDto) => ipcRenderer.invoke(VAULT_CHANNELS.save, entry),
        remove: (providerId: string) => ipcRenderer.invoke(VAULT_CHANNELS.remove, providerId),
        credentials: (providerId: string) =>
            ipcRenderer.invoke(VAULT_CHANNELS.credentials, providerId),
    },
    net: {
        fetch: (request: NetRequestDto) => ipcRenderer.invoke(NET_CHANNEL, request),
    },
    updates: {
        status: () => ipcRenderer.invoke(UPDATE_CHANNELS.status),
        check: () => ipcRenderer.invoke(UPDATE_CHANNELS.check),
        install: () => ipcRenderer.invoke(UPDATE_CHANNELS.install),
        onStatus: (listener) => {
            const receive = (_event: IpcRendererEvent, status: UpdateStatus) => listener(status)
            ipcRenderer.on(UPDATE_CHANNELS.changed, receive)
            return () => {
                ipcRenderer.removeListener(UPDATE_CHANNELS.changed, receive)
            }
        },
    },
}

contextBridge.exposeInMainWorld(BRIDGE_KEY, bridge)
