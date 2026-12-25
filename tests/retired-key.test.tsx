import type { KeyVault } from '@umber/ui'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, test, vi } from 'vitest'

import { KeysProvider, useKeys } from '../packages/ui/src/features/keys/keys-context'

declare global {
    var IS_REACT_ACT_ENVIRONMENT: boolean
}

const remove = vi.fn<KeyVault['remove']>(() => Promise.resolve())
const vault: KeyVault = {
    list: () =>
        Promise.resolve(
            ['openai', 'reve', 'someone-new'].map((providerId) => ({
                providerId,
                keyTail: '1234',
                addedAt: '',
            })),
        ),
    save: () => Promise.reject(new Error('the test never connects a key')),
    remove,
    credentials: () => Promise.resolve(null),
}

let connected: readonly string[] = []

function Probe() {
    connected = [...useKeys().connectedProviders]

    return null
}

test('opening the vault throws out the Reve key and no other, not even one it does not know', async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    await act(async () => {
        createRoot(document.createElement('div')).render(
            <KeysProvider vault={vault}>
                <Probe />
            </KeysProvider>,
        )
        await Promise.resolve()
    })

    expect(remove.mock.calls).toEqual([['reve']])
    expect(connected).toEqual(['openai', 'someone-new'])
})
