import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { bestOffer, findModel } from '../packages/ui/src/features/create/catalog'
import { estimateCost } from '../packages/ui/src/features/create/pricing'
import { defaultModeSettings } from '../packages/ui/src/features/create/settings/reconcile'
import { useComposerSettings } from '../packages/ui/src/features/create/settings/use-composer-settings'
import { useDrafts } from '../packages/ui/src/features/create/use-drafts'
import { useOffers } from '../packages/ui/src/features/create/use-offers'
import { KeysProvider } from '../packages/ui/src/features/keys/keys-context'
import { referenceImage } from './model-request'

/** GPT Image charges by the pixel, so "First image" has a price once the picture is read. */

const PICTURE = referenceImage()
const settings = { ...defaultModeSettings('image'), modelId: 'gpt-image-2.6-flare' }
let root: Root

beforeEach(() => {
    localStorage.clear()
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    vi.stubGlobal('createImageBitmap', () =>
        Promise.resolve({ width: 880, height: 1184, close: vi.fn() }),
    )
    root = createRoot(document.createElement('div'))
})

afterEach(() => {
    act(() => root.unmount())
    vi.unstubAllGlobals()
})

test('a run in the shape of its first picture is priced for that shape', async () => {
    const seen: (number | null)[] = []

    function Probe() {
        const draft = useDrafts().at('first', {
            choices: {
                image: { ...settings, aspectRatio: 'first-image' },
                video: defaultModeSettings('video'),
            },
        })
        const choices = useComposerSettings(draft, true)
        seen.push(useOffers(choices, [], { count: 1, first: PICTURE }).offers[0].cost)

        return null
    }

    await act(() =>
        Promise.resolve(
            root.render(
                <KeysProvider>
                    <Probe />
                </KeysProvider>,
            ),
        ),
    )

    const listed = findModel('image', settings.modelId)

    if (listed === undefined) {
        throw new Error('Test fixture missing its model')
    }

    const { model } = bestOffer(listed, new Set())

    expect(seen[0]).toBeNull()
    expect(seen.at(-1)).toBe(estimateCost(model, { ...settings, aspectRatio: '880:1184' }, 1))
    expect(seen.at(-1)).toBeGreaterThan(0)
})
