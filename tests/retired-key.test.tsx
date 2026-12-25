import type { KeyVault } from '@umber/ui'
import { afterEach, expect, test, vi } from 'vitest'

import { useKeys } from '../packages/ui/src/features/keys/keys-context'
import { closeApp, openStores, vaultWith } from './app'

afterEach(closeApp)

test('opening the vault throws out the Reve key and no other, not even one it does not know', async () => {
    const remove = vi.fn<KeyVault['remove']>(() => Promise.resolve())
    const keys = await openStores(useKeys, {
        vault: vaultWith(['openai', 'reve', 'someone-new'], { remove }),
    })

    expect(new Set(remove.mock.calls.flat())).toEqual(new Set(['reve']))
    expect([...keys().connectedProviders]).toEqual(['openai', 'someone-new'])
})
