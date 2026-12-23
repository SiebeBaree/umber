import { app, type BrowserWindow } from 'electron'

import { quitGuard } from './quit-guard'

/** A page that crashes again this soon after it came back would only keep crashing. */
const CRASH_LOOP = 60_000

/** Hidden while in full screen, a window on macOS leaves its black screen behind. */
function hide(window: BrowserWindow): void {
    if (window.isFullScreen()) {
        window.once('leave-full-screen', () => {
            window.hide()
        })
        window.setFullScreen(false)
    } else {
        window.hide()
    }
}

/**
 * Decides what closing the window does, and brings its page back after a crash.
 * `keepWindow` says whether agents still need the page behind it.
 */
export function keepWindowAlive(window: BrowserWindow, keepWindow: () => boolean): void {
    window.on('close', (event) => {
        // A page that is still down has nothing to keep. The next window starts afresh.
        if (quitGuard.leaving || window.webContents.isCrashed()) return
        if (process.platform !== 'darwin' && quitGuard.holds) {
            // Closing the window is quitting here, so it asks the same question.
            event.preventDefault()
            app.quit()
        } else if (process.platform === 'darwin' && (quitGuard.holds || keepWindow())) {
            // Runs carry on and agents can still reach the app.
            event.preventDefault()
            hide(window)
        }
    })

    // Runs live in the page. When it goes, there is nothing left to ask about.
    window.on('closed', () => {
        quitGuard.report(0)
    })

    let revivedAt = -Infinity
    window.webContents.on('render-process-gone', () => {
        quitGuard.report(0)
        if (quitGuard.leaving || Date.now() - revivedAt < CRASH_LOOP) return
        revivedAt = Date.now()
        window.webContents.reload()
    })
}
