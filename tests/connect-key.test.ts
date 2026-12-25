import { expect, test } from 'vitest'

import { aKey, keyOwner } from '../packages/ui/src/features/keys/key-owner'
import { KEY_PROVIDERS } from '../packages/ui/src/features/keys/key-providers'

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
