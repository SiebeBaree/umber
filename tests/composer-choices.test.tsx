import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import type { ComposerSource } from '../packages/ui/src/features/create/source'
import { useComposer, type Composer } from '../packages/ui/src/features/create/use-composer'
import { KeysProvider } from '../packages/ui/src/features/keys/keys-context'
import type { KeyVault } from '../packages/ui/src/features/keys/vault'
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
