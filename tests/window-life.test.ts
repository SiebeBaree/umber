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
        destroy: () => {
            window.emit('closed')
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

test('a page that crashed comes back, and one that keeps crashing stays down until it is opened again', () => {
    const window = openWindow()
    quitGuard.report(2)
    window.crash()
    expect(window.reload).toHaveBeenCalledOnce()
    // Its runs went with it, so there is nothing to ask about.
    expect(quitGuard.holds).toBe(false)
    expect(window.close()).toBe(false)

    window.crash()
    expect(window.reload).toHaveBeenCalledOnce()
    // Hiding this one would only bring the dead page back.
    expect(window.close()).toBe(true)
})

test('a crash long after the last one is a new one', () => {
    const window = openWindow()
    window.crash()
    vi.advanceTimersByTime(10 * 60_000)
    window.crash()
    expect(window.reload).toHaveBeenCalledTimes(2)
})

test('a page that dies because Umber quits stays down', () => {
    const window = openWindow()
    quitGuard.leaving = true
    window.crash()
    expect(window.reload).not.toHaveBeenCalled()
})

test('a window that is gone takes its runs along, also when the update that closed it fails', () => {
    const window = openWindow()
    quitGuard.report(2)
    // Someone agreed to lose them, and the updater closed the window before it gave up.
    quitGuard.leaving = true
    expect(window.close()).toBe(true)
    window.destroy()
    quitGuard.stayed()
    expect(quitGuard.holds).toBe(false)
})
