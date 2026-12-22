import type { Host } from '@umber/ui'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, test } from 'vitest'

import { HostProvider } from '../packages/ui/src/features/host/host-context'
import { NotificationStack } from '../packages/ui/src/features/notifications/notification-stack'
import { NotificationsProvider } from '../packages/ui/src/features/notifications/notifications-context'
import { FolderSection } from '../packages/ui/src/features/settings/folder-section'

/** A folder the shell cannot get to says so, whatever was asked of it. */

declare global {
    var IS_REACT_ACT_ENVIRONMENT: boolean
}

const refuse = () => Promise.reject(new Error('no access'))
const host: Host = {
    library: {
        folder: () => Promise.resolve('~/Pictures/Umber'),
        chooseFolder: refuse,
        openFolder: refuse,
        save: refuse,
        trash: refuse,
        trashAll: refuse,
        reveal: refuse,
    },
}

beforeEach(async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    const container = document.createElement('div')
    document.body.replaceChildren(container)
    await act(async () => {
        createRoot(container).render(
            <HostProvider value={host}>
                <NotificationsProvider>
                    <FolderSection />
                    <NotificationStack />
                </NotificationsProvider>
            </HostProvider>,
        )
        await Promise.resolve()
    })
})

test.each([
    ['Change', 'Umber could not change your folder'],
    ['Open', 'Umber could not open your folder'],
])('%s that fails says so and keeps the folder on screen', async (label, notice) => {
    const button = [...document.querySelectorAll('button')].find(
        ({ textContent }) => textContent === label,
    )
    await act(async () => {
        button?.click()
        await Promise.resolve()
    })

    expect(document.querySelector('li')?.textContent).toContain(notice)
    expect(document.querySelector('bdi')?.textContent).toBe('~/Pictures/Umber')
})
