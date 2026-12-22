import { act, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { NotificationStack } from '../packages/ui/src/features/notifications/notification-stack'
import {
    NotificationsProvider,
    useNotifications,
    type NotificationsApi,
} from '../packages/ui/src/features/notifications/notifications-context'

/**
 * The notices: bad news waits to be dismissed, a confirmation leaves when its
 * time is up, and the column never outgrows the corner it lives in.
 */

const store: { api: NotificationsApi | null } = { api: null }

function Probe() {
    store.api = useNotifications()

    return null
}

function api(): NotificationsApi {
    if (store.api === null) {
        throw new Error('the probe never mounted')
    }

    return store.api
}

function mount() {
    const container = document.createElement('div')
    document.body.append(container)

    act(() => {
        createRoot(container).render(
            <StrictMode>
                <NotificationsProvider>
                    <Probe />
                    <NotificationStack />
                </NotificationsProvider>
            </StrictMode>,
        )
    })
}

function notify(title: string) {
    act(() => {
        api().notify(title, 'why it happened')
    })
}

function wait(ms: number) {
    act(() => {
        vi.advanceTimersByTime(ms)
    })
}

declare global {
    var IS_REACT_ACT_ENVIRONMENT: boolean
}

beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    store.api = null
    document.body.replaceChildren()
})

afterEach(() => {
    vi.useRealTimers()
})

test('a notice stays until it is dismissed', () => {
    mount()

    notify('Your image didn’t come out')

    const notice = api().notifications[0]

    expect(notice?.title).toBe('Your image didn’t come out')

    act(() => {
        api().dismiss(notice?.id ?? '')
    })

    expect(api().notifications).toEqual([])
})

test('the column never grows past what fits in the corner', () => {
    mount()

    for (const title of ['first', 'second', 'third', 'fourth', 'fifth']) {
        notify(title)
    }

    // Oldest first out, newest kept: the last thing that went wrong is the one
    // still worth reading.
    expect(api().notifications.map((notice) => notice.title)).toEqual([
        'second',
        'third',
        'fourth',
        'fifth',
    ])
})

test('a confirmation leaves by itself, but not from under the pointer', () => {
    vi.useFakeTimers()
    mount()

    act(() => {
        api().notify('Deleted', null, { lifetime: 8000 })
    })

    const card = document.querySelector('li')
    wait(7000)
    act(() => {
        card?.dispatchEvent(new MouseEvent('pointerover', { bubbles: true }))
    })
    wait(20_000)
    expect(api().notifications).toHaveLength(1)

    act(() => {
        card?.dispatchEvent(new MouseEvent('pointerout', { bubbles: true }))
    })
    wait(8000)
    expect(api().notifications).toEqual([])
})

test('the action of a notice runs once and takes the notice down', () => {
    const undo = vi.fn<() => void>()
    mount()

    act(() => {
        api().notify('Deleted', null, { action: { label: 'Undo', run: undo } })
    })
    act(() => {
        document.querySelector<HTMLButtonElement>('li button')?.click()
    })

    expect(undo).toHaveBeenCalledTimes(1)
    expect(api().notifications).toEqual([])
})
