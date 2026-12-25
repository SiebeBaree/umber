import {
    useCallback,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type Dispatch,
    type SetStateAction,
} from 'react'

import type { ImageModel } from '../create/catalog'
import { estimateCost } from '../create/pricing'
import { useGeneration } from '../generate/generation-context'
import { useKeys } from '../keys/keys-context'
import { useNotifications } from '../notifications/notifications-context'
import { lookOf, withScene, type Kit } from './kit'
import { sceneLook } from './palette'
import { readPicture } from './read-picture'
import { sceneOffer, scenePrompt, sceneSettings } from './scene'

export interface SceneApi {
    readonly model: ImageModel
    /** Null when it is unknown. */
    readonly price: number | null
    readonly making: boolean
    readonly make: (idea: string) => Promise<void>
}

/** Puts a finished picture behind the boards. */
function useShowScene(setKit: Dispatch<SetStateAction<Kit>>) {
    const { notify } = useNotifications()

    return useCallback(
        async (file: Blob) => {
            try {
                const { pixels, ...picture } = await readPicture(file)

                setKit((current) => withScene(current, { ...picture, look: sceneLook(pixels) }))
            } catch {
                notify('The scene did not open', 'It is in your gallery.')
            }
        },
        [notify, setKit],
    )
}

/** The model-made background. It lands in the gallery like any run, and behind the boards. */
export function useScene(kit: Kit, setKit: Dispatch<SetStateAction<Kit>>): SceneApi {
    const { start } = useGeneration()
    const { connectedProviders } = useKeys()
    const [making, setMaking] = useState(false)

    const offer = useMemo(() => sceneOffer(connectedProviders), [connectedProviders])
    const { model } = offer
    const latest = useRef({ kit, offer })

    // Before any ordinary effect, because connecting a key makes the scene that
    // was waiting for it from one, and that run has to see the new key.
    useLayoutEffect(() => {
        latest.current = { kit, offer }
    }, [kit, offer])

    const show = useShowScene(setKit)
    const make = useCallback(
        async (idea: string) => {
            const { kit: shown, offer: seller } = latest.current

            // The key that was added sells another model, at another price.
            if (seller.model.id !== model.id) {
                return
            }

            setMaking(true)

            // A run that fails has already said so by the time it answers here.
            const result = await start({
                ...seller,
                origin: 'templates',
                prompt: scenePrompt(idea, lookOf(shown), shown.direction),
                settings: sceneSettings(seller.model),
                references: [],
            })
            const [record] = 'error' in result ? [] : result.records

            if (record !== undefined) {
                await show(record.image)
            }

            setMaking(false)
        },
        [model.id, show, start],
    )

    const price = useMemo(() => estimateCost(model, sceneSettings(model)), [model])

    return useMemo(() => ({ model, price, making, make }), [model, price, making, make])
}
