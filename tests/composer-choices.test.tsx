import { act, useEffect, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import { againChoices, editChoices } from '../packages/ui/src/features/create/settings/choices-of'
import { useStoredSettings } from '../packages/ui/src/features/create/settings/use-stored-settings'
import type { ComposerSource } from '../packages/ui/src/features/create/source'
import { useComposer, type Composer } from '../packages/ui/src/features/create/use-composer'
import { useDrafts } from '../packages/ui/src/features/create/use-drafts'
import type { Creation } from '../packages/ui/src/features/gallery/records'
import { KeysProvider } from '../packages/ui/src/features/keys/keys-context'
import type { KeyVault } from '../packages/ui/src/features/keys/vault'
import { NotificationsProvider } from '../packages/ui/src/features/notifications/notifications-context'
import { vaultWith } from './app'
import { referenceImage } from './model-request'

/** What the composers of New and of an open picture choose and remember, through the hook both use. */

declare global {
    var IS_REACT_ACT_ENVIRONMENT: boolean
}

const SOURCE: ComposerSource = {
    ratio: '1:1',
    open: () => Promise.resolve(referenceImage()),
    parentId: 'second',
    rootId: 'first',
    version: 3,
}

const PICTURE: Creation = {
    id: 'second',
    kind: 'image',
    prompt: 'a lighthouse',
    providerId: 'google',
    via: 'google',
    modelId: 'nano-banana-3',
    modelName: 'Nano Banana 3',
    ratio: '1:1',
    resolution: '1K',
    quality: '',
    createdAt: 1,
    image: new Blob(['lighthouse'], { type: 'image/png' }),
}

let root: Root

beforeEach(() => {
    localStorage.clear()
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    root = createRoot(document.createElement('div'))
})

afterEach(() => {
    act(() => root.unmount())
})

/** The composer of New, or that of a picture, without its panel. And how to read what it holds now. */
function composer(changed?: Creation) {
    const held: { current?: Composer } = {}

    function Probe() {
        const [stored] = useStoredSettings()
        const draft = useDrafts().at(
            'here',
            changed && { mode: changed.kind, choices: editChoices(changed, stored) },
        )
        const composing = useComposer(draft, changed && SOURCE)

        useEffect(() => {
            held.current = composing
        })

        return null
    }

    const now = (): Composer => {
        if (held.current === undefined) {
            throw new Error('The composer is not on screen')
        }

        return held.current
    }

    return { Probe, now }
}

type Shown = ReturnType<typeof composer>

const shape = ({ now }: Shown) => now().choices.settings.aspectRatio
const use = ({ now }: Shown, modelId: string) => act(() => now().choices.update({ modelId }))

async function show(vault: KeyVault, composers: ReactNode) {
    await act(async () => {
        root.render(
            <KeysProvider vault={vault}>
                <NotificationsProvider>{composers}</NotificationsProvider>
            </KeysProvider>,
        )
        await Promise.resolve()
    })
}

test('the composers of an open picture and of New share recent models and the last prompt', async () => {
    const create = composer()
    const piece = composer(PICTURE)
    await show(
        vaultWith(['google']),
        <>
            <create.Probe />
            <piece.Probe />
        </>,
    )

    // A send holds on to the composer it started from while it reads the pictures.
    const sending = piece.now().choices
    act(() => create.now().choices.update({ modelId: 'nano-banana-2' }))
    act(() => sending.remember('make it night', ['nano-banana-3']))

    for (const { choices } of [create.now(), piece.now()]) {
        expect(choices.recent).toEqual(['nano-banana-3'])
        expect(choices.lastPrompt).toBe('make it night')
    }
    expect(create.now().choices.model.id).toBe('nano-banana-2')
})

test("an edit starts on the picture's shape, or on the nearest its model makes", async () => {
    const edit = (rest: Partial<Creation>) => composer({ ...PICTURE, ...rest })
    const known = edit({ ratio: '21:9' })
    const gone = edit({ modelId: 'a-model-that-is-gone', ratio: '1004:1000' })
    const odd = edit({ modelId: 'gpt-image-2.6-flare', ratio: '880:1184' })
    await show(
        vaultWith(['google', 'openai', 'xai']),
        <>
            <known.Probe />
            <gone.Probe />
            <odd.Probe />
        </>,
    )
    expect(shape(known)).toBe('21:9')
    expect(gone.now().choices.model.id).toBe('nano-banana-3')
    expect(shape(gone)).toBe('1:1')

    // GPT Image makes any shape, so it takes the exact one from the picture.
    expect(shape(odd)).toBe('first-image')
    use(odd, 'nano-banana-3')
    expect(shape(odd)).toBe('3:4')
    use(odd, 'gpt-image-2.6-flare')
    expect(shape(odd)).toBe('first-image')

    // A clip is 16:9 or 9:16 on this one.
    act(() => odd.now().draft.change({ mode: 'video' }))
    expect(shape(odd)).toBe('9:16')
    use(odd, 'grok-imagine-video-1-5')
    expect(shape(odd)).toBe('3:4')

    // Whoever asks for the picture's own shape keeps it, and hears why when it cannot be sent.
    act(() => gone.now().choices.update({ aspectRatio: 'first-image' }))
    expect(shape(gone)).toBe('first-image')
})

test('a picture that is made again starts on the nearest shape its model lists', async () => {
    const create = composer()
    await show(vaultWith(['google', 'openai']), <create.Probe />)
    const reuse = (rest: Partial<Creation>) =>
        act(() => {
            const { draft } = create.now()

            draft.change({ choices: againChoices({ ...PICTURE, ...rest }, draft.choices) })
        })

    reuse({ ratio: '21:9' })
    expect(shape(create)).toBe('21:9')
    reuse({ ratio: '880:1184' })
    expect(shape(create)).toBe('3:4')

    // GPT Image could make the exact shape, but there is no picture here to take it from.
    reuse({ modelId: 'gpt-image-2.6-flare', ratio: '1184:880' })
    expect(shape(create)).toBe('4:3')

    // Asking for the shape of a picture means nothing until there is one.
    act(() => create.now().choices.update({ aspectRatio: 'first-image' }))
    expect(shape(create)).toBe('1:1')
    act(() => create.now().assets.add([referenceImage()]))
    expect(shape(create)).toBe('first-image')
})

test('an edit starts from what made its picture, one at a time', async () => {
    const create = composer()
    const edit = composer({ ...PICTURE, ratio: '16:9', resolution: '2K' })
    const retired = composer({ ...PICTURE, modelId: 'reve-create' })
    await show(
        vaultWith(['google']),
        <>
            <create.Probe />
            <edit.Probe />
            <retired.Probe />
        </>,
    )
    act(() => create.now().choices.update({ modelId: 'nano-banana-2', outputCount: 4 }))

    expect(edit.now().choices.settings).toMatchObject({
        modelId: 'nano-banana-3',
        aspectRatio: '16:9',
        resolution: '2K',
        outputCount: 1,
    })
    // Umber no longer has the model that made this one, so it goes on with that of New.
    expect(retired.now().choices.settings.modelId).toBe('nano-banana-2')
})

test('taking the selected model out of a comparison never selects one nobody chose', async () => {
    const create = composer()
    await show(vaultWith(['google']), <create.Probe />)
    const toggle = (id: string) => act(() => create.now().comparison.toggle(id))
    const compared = () => create.now().offers.map(({ offer }) => offer.model.id)

    // MAI-Image-2.7 needs another key, which is only asked for on send.
    toggle('mai-image-2-7')
    toggle('nano-banana-pro')
    expect(compared()).toEqual(['nano-banana-3', 'mai-image-2-7', 'nano-banana-pro'])

    toggle('nano-banana-3')
    expect(compared()).toEqual(['nano-banana-pro', 'mai-image-2-7'])

    // The last one that runs stays, like the last one of all.
    toggle('nano-banana-pro')
    expect(compared()).toEqual(['nano-banana-pro', 'mai-image-2-7'])

    toggle('mai-image-2-7')
    expect(compared()).toEqual(['nano-banana-pro'])
})

test('a compared model sits out as long as it cannot take every picture', async () => {
    const create = composer()
    await show(vaultWith(['google']), <create.Probe />)
    const compared = () => create.now().offers.map(({ offer }) => offer.model.id)

    // FLUX 1.1 [pro] takes one picture, Nano Banana 3 more than that.
    act(() => create.now().comparison.toggle('flux-pro-1-1'))
    act(() => create.now().assets.add([referenceImage()]))
    expect(compared()).toEqual(['nano-banana-3', 'flux-pro-1-1'])

    act(() => create.now().assets.add([referenceImage()]))
    expect(compared()).toEqual(['nano-banana-3'])

    // It is not forgotten when someone adds another one in the meantime.
    act(() => create.now().comparison.toggle('nano-banana-pro'))
    const [first] = create.now().draft.pictures
    act(() => create.now().assets.remove(first?.id ?? ''))
    expect(compared()).toEqual(['nano-banana-3', 'nano-banana-pro', 'flux-pro-1-1'])
})

test('two pictures that are added at once both go along', async () => {
    const create = composer()
    await show(vaultWith(['google']), <create.Probe />)
    act(() => {
        const { assets } = create.now()

        assets.add([referenceImage()])
        assets.add([referenceImage()])
    })
    expect(create.now().draft.pictures).toHaveLength(2)
})
