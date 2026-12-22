// @vitest-environment node
// Electron uses Node event emitters.
/* oxlint-disable unicorn/prefer-event-target */
import { EventEmitter } from 'node:events'

import type { BrowserWindow } from 'electron'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { quitGuard } from '../apps/desktop/src/main/quit-guard'
import { keepWindowAlive } from '../apps/desktop/src/main/window-life'

/** The window of the desktop app, as far as closing it and a crash of its page go. */

vi.mock('../apps/desktop/node_modules/electron', () => ({ app: { quit: vi.fn() }, dialog: {} }))

const platform = process.platform

/** A Mac's window with agents allowed in, so that closing it keeps it. */
function openWindow({ fullScreen = false } = {}) {
    const state = { fullScreen, hidden: false, crashed: false }
    const webContents = Object.assign(new EventEmitter(), {
        isCrashed: () => state.crashed,
        reload: vi.fn(() => {
            state.crashed = false
        }),
    })
    const window = Object.assign(new EventEmitter(), {
        webContents,
        isFullScreen: () => state.fullScreen,
        // The system animates this and says when it is done.
        setFullScreen: vi.fn(),
        hide: () => {
            state.hidden = true
        },
    })
    keepWindowAlive(window as unknown as BrowserWindow, () => true)

    return {
        state,
        reload: webContents.reload,
        /** Whether the window went away for good. */
        close: () => {
            const event = { preventDefault: vi.fn() }
            window.emit('close', event)
            return event.preventDefault.mock.calls.length === 0
        },
        crash: () => {
            state.crashed = true
            webContents.emit('render-process-gone', {}, { reason: 'oom' })
        },
        leftFullScreen: () => {
            state.fullScreen = false
            window.emit('leave-full-screen')
        },
    }
}

beforeEach(() => {
    vi.useFakeTimers()
    Object.defineProperty(process, 'platform', { value: 'darwin' })
})

afterEach(() => {
    vi.useRealTimers()
    Object.defineProperty(process, 'platform', { value: platform })
    quitGuard.stayed()
    quitGuard.report(0)
})

test('a window in full screen leaves it before it hides, or a black screen stays behind', () => {
    const window = openWindow({ fullScreen: true })
    expect(window.close()).toBe(false)
    expect(window.state.hidden).toBe(false)
    window.leftFullScreen()
    expect(window.state.hidden).toBe(true)
})
