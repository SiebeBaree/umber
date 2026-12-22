import { useCallback, useMemo, useState, type Dispatch, type SetStateAction } from 'react'

import { estimateCost } from '../create/pricing'
import { useGeneration } from '../generate/generation-context'
import { useKeys } from '../keys/keys-context'
import { useNotifications } from '../notifications/notifications-context'
import { lookOf, withScene, type Kit } from './kit'
import { sceneLook } from './palette'
import { readPicture } from './read-picture'
import { sceneOffer, scenePrompt, sceneSettings } from './scene'

export interface SceneApi {
    /** Undefined while no connected key sells a model for it. Null when its price is unknown. */
    readonly price: number | null | undefined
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
    const settings = useMemo(
        () => (offer === undefined ? undefined : sceneSettings(offer.model)),
        [offer],
    )

    const show = useShowScene(setKit)
    const make = useCallback(
        async (idea: string) => {
            if (offer === undefined || settings === undefined || making) {
                return
            }

            setMaking(true)

            // A run that fails has already said so by the time it answers here.
            const result = await start({
                ...offer,
                origin: 'templates',
                prompt: scenePrompt(idea, lookOf(kit), kit.direction),
                settings,
                references: [],
            })
            const [record] = 'error' in result ? [] : result.records

            if (record !== undefined) {
                await show(record.image)
            }

            setMaking(false)
        },
        [kit, making, offer, settings, show, start],
    )

    const price =
        offer === undefined || settings === undefined
            ? undefined
            : estimateCost(offer.model, settings)

    return useMemo(() => ({ price, making, make }), [price, making, make])
}
