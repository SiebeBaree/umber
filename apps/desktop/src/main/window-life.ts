import { app, type BrowserWindow } from 'electron'

import { quitGuard } from './quit-guard'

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
 * Decides what closing the window does. `keepWindow` says whether agents still
 * need the page behind it.
 */
export function keepWindowAlive(window: BrowserWindow, keepWindow: () => boolean): void {
    window.on('close', (event) => {
        if (quitGuard.leaving) return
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

    // Its runs died with it, so there is nothing left to ask about.
    window.webContents.on('render-process-gone', () => {
        quitGuard.report(0)
    })
}
