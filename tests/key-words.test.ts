import { expect, test } from 'vitest'

import { aKey } from '../packages/ui/src/features/keys/key-words'

test('a key is named the way people say it', () => {
    expect(aKey('google')).toBe('a Google key')
    expect(aKey('openai')).toBe('an OpenAI key')
    expect(aKey('xai')).toBe('an xAI key')
})
