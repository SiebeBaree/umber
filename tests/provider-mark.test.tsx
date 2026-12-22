import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'

import type { ProviderId } from '../packages/ui/src/features/create/catalog'
import { ProviderMark } from '../packages/ui/src/features/create/catalog/provider-mark'

test('a company Umber no longer carries shows no logo and breaks nothing', () => {
    // How the gallery reads the id off a creation that is older than the catalog.
    const stored: string = 'reve'

    expect(renderToStaticMarkup(<ProviderMark provider={stored as ProviderId} />)).toBe('')
    expect(renderToStaticMarkup(<ProviderMark provider="google" />)).toContain('<svg')
})
