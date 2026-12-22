import { expect, test, vi } from 'vitest'

import {
    defaultModel,
    IMAGE_MODELS,
    type ImageModel,
} from '../packages/ui/src/features/create/catalog'
import { defaultModeSettings } from '../packages/ui/src/features/create/settings/reconcile'
import { creditSentence } from '../packages/ui/src/features/settings/credit'
import { aKey, keyOwner } from '../packages/ui/src/features/settings/key-owner'
import { KEY_PROVIDERS } from '../packages/ui/src/features/settings/key-providers'

/** One listing with a round price, so the arithmetic below can be read. */
vi.mock('../packages/ui/src/features/create/catalog/listings', () => ({
    OPENROUTER_LISTINGS: {
        'nano-banana-3': {
            id: 'google/some-model',
            image: { resolutions: ['1K'], pricePerImage: { '1K': 0.04 } },
        },
    },
    RUNWAY_LISTINGS: {},
}))

const NANO_BANANA = imageModel('nano-banana-3')
const SETTINGS = defaultModeSettings('image')

function imageModel(id: string): ImageModel {
    const found = IMAGE_MODELS.find((model) => model.id === id)

    if (found === undefined) {
        throw new Error(`Test fixture missing model ${id}`)
    }

    return found
}

test('a key that says whose it is belongs to them, whoever was asked for', () => {
    const google = KEY_PROVIDERS.filter(({ id }) => id === 'google')

    expect(keyOwner(' sk-or-v1-abc ')?.id).toBe('openrouter')
    expect(keyOwner('AIzaSyAbc')?.id).toBe('google')
    expect(keyOwner('xai-abc', google)?.id).toBe('xai')
})

test('a key that says nothing is asked about, unless one company is left', () => {
    const runway = KEY_PROVIDERS.filter(({ id }) => id === 'runway')
    const ideogram = KEY_PROVIDERS.filter(({ id }) => id === 'ideogram' || id === 'openrouter')

    expect(keyOwner('4f2a90c1')).toBeUndefined()
    expect(keyOwner('4f2a90c1', ideogram)?.id).toBe('ideogram')
    // Runway keys always start the same way, so this is not one of them.
    expect(keyOwner('4f2a90c1', runway)).toBeUndefined()
})

test('a key is named the way people say it', () => {
    expect(aKey('google')).toBe('a Google key')
    expect(aKey('openai')).toBe('an OpenAI key')
    expect(aKey('xai')).toBe('an xAI key')
})

test('the credit sentence counts only what can be spent, and rounds down', () => {
    // $4 of the $5 can be spent, at $0.04 a picture.
    expect(creditSentence(NANO_BANANA, SETTINGS)).toBe(
        '$5 of credit costs $5.80 and is enough for about 100 pictures.',
    )
})

test('without a price to count with, the sentence promises no number', () => {
    const general = '$5 of credit costs $5.80 and runs almost every model.'

    expect(creditSentence()).toBe(general)
    // OpenRouter does not sell this one here.
    expect(creditSentence(defaultModel('video'), defaultModeSettings('video'))).toBe(general)
})
