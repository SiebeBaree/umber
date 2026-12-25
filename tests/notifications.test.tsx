import { act, StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { Notice, useNotice } from '../packages/ui/src/features/bar/notice'
import {
    NotificationsProvider,
    undoWith,
    useNotifications,
    type NotificationsApi,
} from '../packages/ui/src/features/notifications/notifications-context'

/**
 * The notices: bad news waits to be dismissed, a confirmation leaves when its
 * time is up or when there is something newer to say, and only a few are kept.
 */

const store: { api: NotificationsApi | null } = { api: null }

function Probe() {
    const notifications = useNotifications()

    useEffect(() => {
        store.api = notifications
    })

    return null
}

function Latest() {
    const { holding, notice } = useNotice()

    return notice === undefined ? null : <Notice holding={holding} notice={notice} />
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
                    <Latest />
                </NotificationsProvider>
            </StrictMode>,
        )
    })
}

function notify(title: string) {
    act(() => {
        api().notify({ title, body: 'why it happened' })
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

    notify('Your picture didn’t come out')

    const notice = api().notifications[0]

    expect(notice?.title).toBe('Your picture didn’t come out')

    act(() => {
        api().dismiss(notice?.id ?? '')
    })

    expect(api().notifications).toEqual([])
})

test('only the latest few are kept', () => {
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

test('a confirmation is old news as soon as there is another notice', () => {
    mount()
    act(() => {
        api().notify({ title: 'Copied', lifetime: 8000 })
    })
    notify('Your picture didn’t come out')
    act(() => {
        api().notify({ title: 'Saved', lifetime: 8000 })
    })

    expect(api().notifications.map(({ title }) => title)).toEqual([
        'Your picture didn’t come out',
        'Saved',
    ])
    // The latest is the one on screen.
    expect(document.body.textContent).toBe('Saved')
})

test('a notice that takes something back outlives newer ones', () => {
    mount()
    act(() => {
        api().notify({ title: 'Deleted', lifetime: 8000, action: undoWith(() => {}) })
        api().notify({ title: 'Copied', lifetime: 8000 })
        api().notify({ title: 'Saved', lifetime: 8000 })
    })

    expect(api().notifications.map(({ title }) => title)).toEqual(['Deleted', 'Saved'])
})

test('a confirmation leaves by itself, but not from under the pointer', () => {
    vi.useFakeTimers()
    mount()

    act(() => {
        api().notify({ title: 'Deleted', lifetime: 8000 })
    })

    const card = document.querySelector('p')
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

test('it stays under the pointer when the focus leaves it', () => {
    vi.useFakeTimers()
    mount()
    act(() => {
        api().notify({ title: 'Deleted', lifetime: 8000, action: undoWith(() => {}) })
    })

    const undo = document.querySelector('button')
    act(() => {
        undo?.dispatchEvent(new MouseEvent('pointerover', { bubbles: true }))
        undo?.focus()
    })
    act(() => undo?.blur())
    wait(20_000)
    expect(api().notifications).toHaveLength(1)

    act(() => {
        undo?.dispatchEvent(new MouseEvent('pointerout', { bubbles: true }))
    })
    wait(8000)
    expect(api().notifications).toEqual([])
})

test('the action of a notice runs once and takes the notice down', () => {
    const undo = vi.fn<() => void>()
    mount()

    act(() => {
        api().notify({ title: 'Deleted', action: { label: 'Undo', run: undo } })
    })
    act(() => {
        document.querySelector('button')?.click()
    })

    expect(undo).toHaveBeenCalledTimes(1)
    expect(api().notifications).toEqual([])
})
