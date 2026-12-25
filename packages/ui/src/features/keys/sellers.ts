import { offersOf, type Model } from '../create/catalog'
import { KEY_PROVIDERS, type KeyProvider } from './key-providers'

/** Everyone whose key runs at least one of these models. */
export function sellersOf(models: readonly Model[]): readonly KeyProvider[] {
    const ids = new Set(models.flatMap((model) => offersOf(model).map(({ via }) => via)))

    return KEY_PROVIDERS.filter(({ id }) => ids.has(id))
}
