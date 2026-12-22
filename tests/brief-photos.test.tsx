import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, test, vi } from 'vitest'

import {
    NotificationsProvider,
    PASSING_MS,
    useNotifications,
    type AppNotification,
} from '../packages/ui/src/features/notifications/notifications-context'
import { useBrief } from '../packages/ui/src/features/templates/use-brief'

/** How many pictures the website and product templates take, and what they say about the rest. */

// jsdom reads no pictures. This one takes a moment, like the real one.
vi.mock('../packages/ui/src/features/templates/fit-photo', () => ({
    fitPhoto: (file: File) =>
        new Promise<Blob>((resolve, reject) => {
            setTimeout(() => {
                if (file.name === 'broken.png') {
                    reject(new Error('Umber couldn’t read broken.png.'))
                } else {
                    resolve(file)
                }
            }, 1)
        }),
}))

let brief: ReturnType<typeof useBrief>
let notices: readonly AppNotification[]

function Probe() {
    brief = useBrief(3)
    notices = useNotifications().notifications

    return null
}

declare global {
    var IS_REACT_ACT_ENVIRONMENT: boolean
}

const pictures = (...names: readonly string[]) => names.map((name) => new File([name], name))

async function add(...batches: readonly (readonly File[])[]) {
    await act(async () => {
        for (const files of batches) {
            brief.add(files)
        }
        await new Promise((resolve) => {
            setTimeout(resolve, 50)
        })
    })
}

beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    // jsdom does not implement object URLs.
    URL.createObjectURL = () => 'blob:test'
    URL.revokeObjectURL = () => null

    act(() => {
        createRoot(document.createElement('div')).render(
            <NotificationsProvider>
                <Probe />
            </NotificationsProvider>,
        )
    })
})

test('says how many pictures did not fit', async () => {
    await add(pictures('1.png', '2.png', '3.png', '4.png', '5.png'))
    expect(brief.photos).toHaveLength(3)
    expect(notices).toMatchObject([
        { title: 'Up to 3 pictures fit', body: 'Umber left out 2.', lifetime: PASSING_MS },
    ])
})

test('a file it cannot read takes no room from the next one', async () => {
    await add(pictures('1.png', 'broken.png', '2.png', '3.png'))
    expect(brief.photos).toHaveLength(3)
    expect(notices).toMatchObject([
        {
            title: 'This picture was not added',
            body: 'Umber couldn’t read broken.png.',
            lifetime: PASSING_MS,
        },
    ])
})

test('two lots added at once are counted together', async () => {
    await add(pictures('1.png', '2.png'), pictures('3.png', '4.png'))
    expect(brief.photos).toHaveLength(3)
    expect(notices).toMatchObject([{ body: 'Umber left out 1.' }])
})
