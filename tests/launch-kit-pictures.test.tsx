import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, test, vi } from 'vitest'

import { useAssetFilePicker } from '../packages/ui/src/features/create/asset-picker'
import type { AssetCapabilities } from '../packages/ui/src/features/create/catalog'
import { EMPTY_KIT } from '../packages/ui/src/features/launch-kit/kit'
import { usePictures } from '../packages/ui/src/features/launch-kit/use-pictures'
import {
    NotificationsProvider,
    PASSING_MS,
    useNotifications,
    type AppNotification,
} from '../packages/ui/src/features/notifications/notifications-context'

// jsdom reads no pictures.
vi.mock('../packages/ui/src/features/launch-kit/read-picture', () => ({
    readPicture: () => Promise.resolve({ image: {}, width: 1320, height: 2868, pixels: [] }),
}))

declare global {
    var IS_REACT_ACT_ENVIRONMENT: boolean
}

const SCREENSHOTS: AssetCapabilities = {
    frames: false,
    lastFrame: false,
    maxReferences: 8,
    types: ['image/png'],
}

let boards = 0
let notices: readonly AppNotification[] = []

function Probe() {
    const [kit, setKit] = useState(EMPTY_KIT)
    const { input } = useAssetFilePicker(SCREENSHOTS, usePictures(kit, setKit))

    boards = kit.boards.length
    notices = useNotifications().notifications

    return input
}

/** Picks files the way Chrome does: its list is live, and empties when the input is cleared. */
async function pick(input: HTMLInputElement, files: File[]) {
    Object.defineProperty(input, 'files', { value: files })
    Object.defineProperty(input, 'value', {
        get: () => '',
        set: () => {
            files.length = 0
        },
    })

    await act(async () => {
        input.dispatchEvent(new Event('change', { bubbles: true }))
        await new Promise((resolve) => {
            setTimeout(resolve, 5)
        })
    })
}

test('says how many screenshots from the file dialog did not fit', async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    // jsdom does not implement object URLs.
    URL.createObjectURL = () => 'blob:test'

    const page = document.createElement('div')
    document.body.append(page)
    act(() => {
        createRoot(page).render(
            <NotificationsProvider>
                <Probe />
            </NotificationsProvider>,
        )
    })

    const input = page.querySelector('input')
    if (input === null) throw new Error('No file input')
    await pick(
        input,
        Array.from({ length: 12 }, (_, place) => new File([''], `${place}.png`)),
    )

    expect(boards).toBe(8)
    expect(notices).toMatchObject([
        { title: 'Up to 8 screenshots fit', body: 'Umber left out 4.', lifetime: PASSING_MS },
    ])
})
