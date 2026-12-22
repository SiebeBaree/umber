import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import type { ComposerSource } from '../packages/ui/src/features/create/source'
import { useComposer, type Composer } from '../packages/ui/src/features/create/use-composer'
import type { Creation } from '../packages/ui/src/features/gallery/records'
import { KeysProvider } from '../packages/ui/src/features/keys/keys-context'
import type { KeyVault } from '../packages/ui/src/features/keys/vault'
import { editSettingsOf, settingsOf } from '../packages/ui/src/features/viewer/source-of'
import { referenceImage } from './model-request'

/** What the composers on Create and in the viewer choose and remember, through the hook both use. */

declare global {
    var IS_REACT_ACT_ENVIRONMENT: boolean
}

const SOURCE: ComposerSource = {
    file: referenceImage(),
    mode: 'image',
    parentId: 'second',
    rootId: 'first',
    version: 3,
    settings: {},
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
    url: 'blob:second',
    mediaType: 'image/png',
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

/** A composer without its panel, and how to read what it holds now. */
function composer(source?: ComposerSource) {
    const held: { current?: Composer } = {}

    function Probe() {
        held.current = useComposer(source)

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

/** A vault that holds a key of each of these makers. */
const vaultWith = (providers: readonly string[]): KeyVault => ({
    list: () =>
        Promise.resolve(providers.map((providerId) => ({ providerId, keyTail: '', addedAt: '' }))),
    save: () => Promise.reject(new Error('Not in this test')),
    remove: () => Promise.resolve(),
    credentials: () => Promise.resolve(null),
})

async function show(vault: KeyVault, composers: ReactNode) {
    await act(async () => {
        root.render(<KeysProvider vault={vault}>{composers}</KeysProvider>)
        await Promise.resolve()
    })
}

test('a composer in the viewer and the one on Create share pins, recent models and the last prompt', async () => {
    const create = composer()
    const viewer = composer(SOURCE)
    await show(
        vaultWith(['google']),
        <>
            <create.Probe />
            <viewer.Probe />
        </>,
    )

    // A send holds on to the composer it started from while it reads the pictures.
    const sending = viewer.now().choices
    act(() => viewer.now().choices.toggleStar('nano-banana-pro'))
    act(() => create.now().choices.update({ modelId: 'nano-banana-2' }))
    act(() => sending.remember('make it night', ['nano-banana-3']))

    for (const { choices } of [create.now(), viewer.now()]) {
        expect([...choices.starred]).toEqual(['nano-banana-pro'])
        expect(choices.recent).toEqual(['nano-banana-3'])
        expect(choices.lastPrompt).toBe('make it night')
    }
    expect(create.now().choices.model.id).toBe('nano-banana-2')
})

test("an edit starts on the picture's shape, or on the nearest its model makes", async () => {
    const edit = (rest: Partial<Creation>) =>
        composer({ ...SOURCE, settings: editSettingsOf({ ...PICTURE, ...rest }) })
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
    act(() => odd.now().setMode('video'))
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
        act(() => create.now().choices.update(settingsOf({ ...PICTURE, ...rest })))

    reuse({ ratio: '21:9' })
    expect(shape(create)).toBe('21:9')
    reuse({ ratio: '880:1184' })
    expect(shape(create)).toBe('3:4')

    // GPT Image could make the exact shape, but there is no picture here to take it from.
    reuse({ modelId: 'gpt-image-2.6-flare', ratio: '1184:880' })
    expect(shape(create)).toBe('4:3')

    act(() => create.now().choices.update({ aspectRatio: 'first-image' }))
    expect(shape(create)).toBe('first-image')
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
