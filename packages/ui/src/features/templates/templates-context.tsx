import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react'

import { clearPersistedState } from '../../lib/persisted-state'
import { useProductSet, type ProductApi } from './product/use-product-set'
import { PROFILE_PREFS_KEY } from './profile/profile-prefs'
import { useProfileSet, type ProfileSetApi } from './profile/use-profile-set'
import { useYouPhotos, type YouPhotosApi } from './profile/use-you-photos'
import { useWebsiteSet, type WebsiteApi } from './website/use-website-set'

/** The profile template: the set, and the photos of the person it is made from. */
export interface ProfileApi extends ProfileSetApi {
    readonly you: YouPhotosApi
}

/**
 * Templates' state, held above the router so a set keeps rendering and stays
 * put while the user looks at the gallery and comes back.
 */
export interface TemplatesApi {
    readonly profile: ProfileApi
    readonly website: WebsiteApi
    readonly product: ProductApi
    /** Forgets the photos, the sets and the remembered choices. For Erase all data. */
    readonly erase: () => Promise<void>
}

const TemplatesContext = createContext<TemplatesApi | null>(null)

export function TemplatesProvider({ children }: { readonly children: ReactNode }) {
    const you = useYouPhotos()
    const profileSet = useProfileSet(you.photos)
    const website = useWebsiteSet()
    const product = useProductSet()

    const { clear } = you
    const { reset: resetProfile } = profileSet
    const { reset: resetWebsite } = website
    const { reset: resetProduct } = product

    const erase = useCallback(async () => {
        resetProfile()
        resetWebsite()
        resetProduct()
        await clear()
        clearPersistedState(PROFILE_PREFS_KEY)
    }, [clear, resetProduct, resetProfile, resetWebsite])

    const profile = useMemo(() => ({ ...profileSet, you }), [profileSet, you])
    const value = useMemo<TemplatesApi>(
        () => ({ profile, website, product, erase }),
        [erase, product, profile, website],
    )

    return <TemplatesContext.Provider value={value}>{children}</TemplatesContext.Provider>
}

export function useTemplates(): TemplatesApi {
    const api = useContext(TemplatesContext)

    if (api === null) {
        throw new Error('useTemplates must be used inside a TemplatesProvider')
    }

    return api
}
