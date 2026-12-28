import { join } from 'node:path'

import { app, ipcMain, net } from 'electron'

import { ANALYTICS_CHANNELS, toOperatingSystem } from '../shared/bridge'
import { Analytics } from './analytics'
import { rendererOnly } from './ipc-guard'

/** Null where nothing can be sent: in development, and in a build without a key. */
async function startAnalytics(): Promise<Analytics | null> {
    const key = import.meta.env.MAIN_VITE_POSTHOG_KEY
    if (!app.isPackaged || !key) return null

    const analytics = new Analytics({
        path: join(app.getPath('userData'), 'analytics.json'),
        key,
        version: app.getVersion(),
        os: toOperatingSystem(process.platform),
        post: (url, body) =>
            net.fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body,
            }),
    })
    // A disk that is full is no reason not to start.
    await analytics.start().catch(() => null)
    // The last few seconds may get lost. Quitting never waits for them.
    app.once('will-quit', () => void analytics.send())

    return analytics
}

export async function registerAnalyticsIpc(): Promise<void> {
    const analytics = await startAnalytics()
    ipcMain.handle(
        ANALYTICS_CHANNELS.isOn,
        rendererOnly(() => analytics?.isOn ?? null),
    )
    ipcMain.handle(
        ANALYTICS_CHANNELS.setOn,
        rendererOnly((on: unknown) => analytics?.setOn(on)),
    )
    ipcMain.handle(
        ANALYTICS_CHANNELS.track,
        rendererOnly((event: unknown) => analytics?.track(event)),
    )
    ipcMain.handle(
        ANALYTICS_CHANNELS.forget,
        rendererOnly(() => analytics?.forget()),
    )
}
