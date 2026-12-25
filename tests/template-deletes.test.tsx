import type { KeyVault } from '@umber/ui'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { AppProviders } from '../packages/ui/src/app-providers'
import { clearCreations } from '../packages/ui/src/features/gallery/creations-db'
import { useGallery } from '../packages/ui/src/features/gallery/gallery-context'
import { briefStage } from '../packages/ui/src/features/templates/brief-set'
import { useTemplates } from '../packages/ui/src/features/templates/templates-context'
import {
    directionsOf,
    followUpsOf,
    websiteStage,
} from '../packages/ui/src/features/templates/website/website-set'

/**
 * Deleting a picture somebody does not want from a set they paid for: the set
 * goes on with one picture less, and what is left asks for no new run.
 */

vi.mock('../packages/ui/src/features/generate/engine', () => ({
    runGeneration: () => Promise.resolve([new Blob(['picture'], { type: 'image/png' })]),
}))

const vault: KeyVault = {
    list: () => Promise.resolve([{ providerId: 'google', keyTail: '1234', addedAt: '' }]),
    save: () => Promise.reject(new Error('the test never connects a key')),
    remove: () => Promise.resolve(),
    credentials: () => Promise.resolve({ apiKey: 'test-key' }),
}

let templates: ReturnType<typeof useTemplates>
let gallery: ReturnType<typeof useGallery>
let root: Root

function Probe() {
    templates = useTemplates()
    gallery = useGallery()

    return null
}

declare global {
    var IS_REACT_ACT_ENVIRONMENT: boolean
}

/** Runs one change and lets everything that follows from it settle. */
async function run(change: () => void) {
    await act(async () => {
        change()
        await new Promise((resolve) => {
            setTimeout(resolve, 20)
        })
    })
}

type AnySet = typeof templates.product.set | typeof templates.profile.set

/** Deletes the picture in this place of the set, the way the viewer does. */
async function deletePicture(set: AnySet, place: number) {
    const photo = set?.shots[place]?.photo

    if (photo == null) {
        throw new Error(`no picture in place ${place}`)
    }

    await run(() => {
        gallery.remove([photo.image.id])
    })
}

const productStage = () => briefStage(templates.product.set, templates.product.brief)
const stageOfWebsite = () => websiteStage(templates.website.set, templates.website.brief)

beforeEach(async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    // jsdom does not implement object URLs.
    URL.createObjectURL = () => `blob:${crypto.randomUUID()}`
    URL.revokeObjectURL = () => null
    localStorage.clear()
    await clearCreations()

    root = createRoot(document.createElement('div'))
    await run(() => {
        root.render(
            <AppProviders host={undefined} mcp={undefined} updates={undefined} vault={vault}>
                <Probe />
            </AppProviders>,
        )
    })
})

afterEach(() => {
    act(() => {
        root.unmount()
    })
})

test('a finished product set stays finished with one picture less, until it is put back', async () => {
    await run(() => {
        templates.product.start()
    })
    const all = templates.product.set?.shots.map(({ id }) => id) ?? []
    expect(productStage()).toBe('done')

    await deletePicture(templates.product.set, 1)
    expect(productStage()).toBe('done')
    expect(templates.product.set?.shots.map(({ id }) => id)).toEqual(all.toSpliced(1, 1))

    await run(() => {
        gallery.undo()
    })
    expect(templates.product.set?.shots.map(({ id }) => id)).toEqual(all)
})

test('a picture deleted while it is made again gives its place to the new one', async () => {
    await run(() => {
        templates.product.start()
    })
    const all = templates.product.set?.shots.map(({ id }) => id) ?? []

    await run(() => {
        gallery.remove([templates.product.set?.shots[0]?.photo?.image.id ?? ''])
        templates.product.actions.redo(all[0] ?? '')
    })
    expect(templates.product.set?.shots.map(({ id }) => id)).toEqual(all)
    expect(productStage()).toBe('done')
})

test('a set goes with the last of its pictures', async () => {
    await run(() => {
        templates.product.start()
    })
    await run(() => {
        gallery.remove(templates.product.set?.shots.map(({ photo }) => photo?.image.id ?? '') ?? [])
    })
    expect(templates.product.set).toBeNull()
})

test('a website set asks for another direction once the chosen one is deleted', async () => {
    await run(() => {
        templates.website.start()
    })
    await deletePicture(templates.website.set, 0)
    expect(stageOfWebsite()).toBe('pick')

    const [first] = templates.website.set?.shots ?? []
    await run(() => {
        templates.website.pick(first?.id ?? '')
    })
    expect(stageOfWebsite()).toBe('follow')

    await deletePicture(templates.website.set, 0)
    expect(stageOfWebsite()).toBe('pick')
})

test('a finished website set can be exported without its main picture', async () => {
    await run(() => {
        templates.website.start()
    })
    await run(() => {
        templates.website.pick(templates.website.set?.shots[0]?.id ?? '')
    })
    await run(() => {
        templates.website.follow()
    })
    expect(stageOfWebsite()).toBe('done')

    await deletePicture(templates.website.set, 0)
    expect(stageOfWebsite()).toBe('done')
    expect(templates.website.set && directionsOf(templates.website.set)).toHaveLength(2)

    // With another direction chosen, the rest that was made is out of sight.
    await run(() => {
        templates.website.pick(templates.website.set?.shots[0]?.id ?? '')
    })
    await deletePicture(templates.website.set, 1)
    await deletePicture(templates.website.set, 0)
    expect(templates.website.set).toBeNull()
})

test('a direction deleted before the rest was made comes back with its own rest', async () => {
    const website = () => {
        const { set } = templates.website

        return {
            directions: set === null ? [] : directionsOf(set).map(({ id }) => id),
            rest: set === null ? [] : followUpsOf(set).map(({ id }) => id),
        }
    }
    const follow = async (direction: string) => {
        await run(() => {
            templates.website.pick(direction)
        })
        await run(() => {
            templates.website.follow()
        })
    }

    await run(() => {
        templates.website.start()
    })
    const all = website().directions
    const [first = '', second = ''] = all
    await follow(first)
    const { rest } = website()
    await deletePicture(templates.website.set, 0)
    await follow(second)
    expect(website().directions).toEqual(all.slice(1))

    await run(() => {
        gallery.undo()
    })
    expect(website().directions).toEqual(all)
    await run(() => {
        templates.website.pick(first)
    })
    expect(website().rest).toEqual(rest)
})

test('making the rest again after deleting it asks for each picture once', async () => {
    await run(() => {
        templates.website.start()
    })
    await run(() => {
        templates.website.pick(templates.website.set?.shots[0]?.id ?? '')
    })
    await run(() => {
        templates.website.follow()
    })
    const rest = templates.website.set === null ? [] : followUpsOf(templates.website.set)
    await run(() => {
        gallery.remove(rest.map(({ photo }) => photo?.image.id ?? ''))
    })
    expect(stageOfWebsite()).toBe('follow')

    await run(() => {
        templates.website.follow()
    })
    expect(gallery.creations?.kept).toHaveLength(3 + rest.length)
    expect(stageOfWebsite()).toBe('done')

    // The new ones took the place of the old, which go back to the gallery only.
    await run(() => {
        gallery.undo()
    })
    expect(templates.website.set && followUpsOf(templates.website.set)).toHaveLength(rest.length)
})

test('the size of a profile set counts the photos that are still there', async () => {
    act(() => {
        templates.profile.plan()
    })
    const planned = templates.profile.count
    await run(() => {
        templates.profile.make(templates.profile.set?.shots.map(({ id }) => id) ?? [])
    })
    await deletePicture(templates.profile.set, 0)
    expect(templates.profile.count).toBe(planned - 1)

    act(() => {
        templates.profile.resize(planned)
    })
    expect(templates.profile.count).toBe(planned)

    act(() => {
        templates.profile.resize(planned - 1)
    })
    expect(templates.profile.count).toBe(planned - 1)

    act(() => {
        templates.profile.plan()
    })
    expect(templates.profile.count).toBe(planned - 1)
})
