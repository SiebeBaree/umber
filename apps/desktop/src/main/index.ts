/* eslint-disable import/max-dependencies -- Starts every part of the shell, in the order they need each other. */
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { app, autoUpdater, BrowserWindow, ipcMain, session, shell, type Event } from 'electron'

import { RUNS_AT_RISK_CHANNEL } from '../shared/bridge'
import { rendererOnly, trustRendererUrl } from './ipc-guard'
import { registerLibraryIpc } from './library'
import { registerMcpIpc } from './mcp'
import { installMenu } from './menu'
import { registerNetIpc } from './net'
import { registerOpenRouterIpc } from './openrouter-sign-in'
import { quitGuard } from './quit-guard'
import { CONTENT_SECURITY_POLICY, isAllowedExternalUrl, isRendererUrl } from './security'
import { registerUpdatesIpc } from './updates'
import { registerVaultIpc } from './vault'
import { createWindowOptions } from './window'

const APP_USER_MODEL_ID = 'com.umber.app'

/** Set by `electron-vite dev`; absent in a packaged build. */
const rendererDevServerUrl = process.env['ELECTRON_RENDERER_URL']
const isDev = rendererDevServerUrl !== undefined
let mcp: Awaited<ReturnType<typeof registerMcpIpc>> | undefined
let quitting = false
app.on('before-quit', (event) => {
    if (quitGuard.holds) {
        event.preventDefault()
        quitGuard.before(() => {
            app.quit()
        })
    } else {
        quitting = true
    }
})
// Squirrel closes windows before app's before-quit. Let the window kept for agents close too.
autoUpdater.on('before-quit-for-update', () => {
    quitting = true
})

/** The one document the window is ever allowed to hold. */
function rendererUrl(): string {
    return rendererDevServerUrl ?? pathToFileURL(join(__dirname, '../renderer/index.html')).href
}

function applyContentSecurityPolicy(): void {
    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
        callback({
            responseHeaders: {
                ...details.responseHeaders,
                'Content-Security-Policy': [CONTENT_SECURITY_POLICY],
            },
        })
    })
}

/**
 * Pins the window to the app's own document.
 *
 * Without this the window will follow anything that asks it to navigate — a
 * link or a file dropped onto the page, a redirect off a request — and since
 * the preload is attached to the `webContents` rather than to an origin, the
 * page that landed there would be handed the vault. There is nowhere in Umber
 * that legitimately navigates the top frame: routes are hash changes, which do
 * not raise these events, and outside links open in the browser.
 */
function pinToRenderer(window: BrowserWindow, appUrl: string): void {
    const guard = (event: Event, url: string) => {
        if (isRendererUrl(url, appUrl)) {
            return
        }

        console.warn('Refused to navigate the window to', url)
        event.preventDefault()
    }

    window.webContents.on('will-navigate', guard)
    window.webContents.on('will-redirect', guard)
}

function createMainWindow(): BrowserWindow {
    const window = new BrowserWindow(
        createWindowOptions(join(__dirname, '../preload/index.js'), app.getVersion()),
    )

    // Avoid the white flash: reveal the window only once React has painted.
    window.on('ready-to-show', () => {
        window.show()
    })

    // Never open a second Electron window for a link; hand https: to the browser.
    window.webContents.setWindowOpenHandler(({ url }) => {
        if (isAllowedExternalUrl(url)) {
            void shell.openExternal(url)
        }
        return { action: 'deny' }
    })

    window.on('close', (event) => {
        if (quitting) return
        if (process.platform !== 'darwin' && quitGuard.holds) {
            // Closing the window is quitting here, so it asks the same question.
            event.preventDefault()
            app.quit()
        } else if (process.platform === 'darwin' && (quitGuard.holds || mcp?.keepWindow())) {
            // Runs carry on and agents can still reach the app.
            event.preventDefault()
            window.hide()
        }
    })

    // Its runs died with it, so there is nothing left to ask about.
    window.webContents.on('render-process-gone', () => {
        quitGuard.report(0)
    })

    const appUrl = rendererUrl()
    pinToRenderer(window, appUrl)
    void window.loadURL(appUrl)

    return window
}

function registerQuitIpc(): void {
    ipcMain.handle(
        RUNS_AT_RISK_CHANNEL,
        rendererOnly((count: unknown) => {
            if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0)
                throw new Error('Malformed run count')
            quitGuard.report(count)
        }),
    )
}

async function start(): Promise<void> {
    await app.whenReady()

    app.setAppUserModelId(APP_USER_MODEL_ID)

    if (!isDev) {
        applyContentSecurityPolicy()
    }

    // Before any handler is registered: the guards read it on every call.
    trustRendererUrl(rendererUrl())

    installMenu({ isDev })
    registerVaultIpc()
    registerNetIpc()
    registerOpenRouterIpc()
    registerUpdatesIpc()
    registerQuitIpc()
    await registerLibraryIpc()
    mcp = await registerMcpIpc()
    createMainWindow()

    // macOS: clicking the dock icon with no windows open reopens one.
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createMainWindow()
        } else {
            BrowserWindow.getAllWindows()[0]?.show()
        }
    })
}

start().catch((error: unknown) => {
    console.error('Umber failed to start', error)
    app.quit()
})

app.on('window-all-closed', () => {
    // macOS apps conventionally stay alive after the last window closes.
    if (process.platform !== 'darwin') {
        app.quit()
    }
})
