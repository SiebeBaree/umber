import { act } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import type { UpdateChecker, UpdateStatus } from '../packages/ui/src/features/updates/checker'
import { closeApp, openApp, press } from './app'

/** The line in Settings that follows an update from the main process. */

let receive: (status: UpdateStatus) => void
const unsubscribe = vi.fn()
let checker: UpdateChecker

const says = (words: string) => expect(document.body.textContent).toContain(words)
const buttons = () => [...document.querySelectorAll('button')].map(({ textContent }) => textContent)

beforeEach(() => {
    unsubscribe.mockClear()
    checker = {
        status: () => Promise.resolve({ state: 'idle', latestVersion: null }),
        check: vi.fn(() => Promise.resolve()),
        install: vi.fn(() => Promise.resolve()),
        onStatus: (listener) => {
            receive = listener

            return unsubscribe
        },
    }
})

afterEach(closeApp)

const open = () => openApp('/settings/general', { host: { version: '0.2.0' }, updates: checker })

test('shows progress, restart and retry from main-process events without starting downloads', async () => {
    await open()
    says('Umber 0.2.0')
    expect(checker.check).not.toHaveBeenCalled()

    act(() => receive({ state: 'downloading', latestVersion: '0.3.0', percent: 42 }))
    says('0.3.0 is on its way, 42%')
    expect(buttons()).not.toContain('Restart to update')

    act(() => receive({ state: 'ready', latestVersion: '0.3.0' }))
    await press('Restart to update')
    expect(checker.install).toHaveBeenCalledOnce()

    act(() => receive({ state: 'installing', latestVersion: '0.3.0' }))
    says('Restarting')
    expect(buttons()).not.toContain('Restart to update')

    act(() => receive({ state: 'error', latestVersion: '0.3.0', message: 'It broke off.' }))
    says('It broke off.')
    await press('Try again')
    expect(checker.check).toHaveBeenCalledOnce()
})

test('a late snapshot cannot overwrite a newer event and subscriptions are cleaned up', async () => {
    let resolveSnapshot: ((status: UpdateStatus) => void) | undefined
    checker.status = () =>
        new Promise((resolve) => {
            resolveSnapshot = resolve
        })
    await open()
    act(() => receive({ state: 'ready', latestVersion: '0.3.0' }))
    act(() => resolveSnapshot?.({ state: 'idle', latestVersion: null }))
    says('0.3.0 is ready')

    closeApp()
    // StrictMode's initial cleanup plus the real unmount.
    expect(unsubscribe).toHaveBeenCalledTimes(2)
})
