import { useCallback, useLayoutEffect, useRef, type MutableRefObject } from 'react'

import { bestOffer, type ImageModel } from '../create/catalog'
import { toCreation, type CreationRecord } from '../gallery/records'
import { useGeneration } from '../generate/generation-context'
import { useKeys } from '../keys/keys-context'
import { templateSettings } from './template-model'
import type { Shot, ShotSet } from './template-set'
import type { SetState } from './use-set-state'

/**
 * Rendering a set. Each shot is one run through the generation store like any
 * other, so it lands in the gallery and in usage, and a failure gets the usual
 * notification; here the shot just goes back to its prompt.
 */

/** Renders at once. Four parallel calls is what a 4-image run already makes. */
const MAX_RENDERS = 4

/** What a template sends for one shot: its rules around the shot's text, and the pictures that go along. */
export interface ShotRequest {
    readonly prompt: string
    readonly references: readonly File[]
}

export interface RenderPlan<Set extends ShotSet> {
    readonly model: ImageModel
    /** Asked right before the shot starts, so it reads the set as it is by then. */
    readonly request: (shot: Shot, set: Set) => ShotRequest | Promise<ShotRequest>
    /** Hears about every shot that landed. */
    readonly onLanded?: (shot: Shot) => void
}

/** Back to its prompt, or to the photo it already had. */
function idle(shot: Shot): Shot {
    return { ...shot, status: 'idle' }
}

/** The shot with its new picture, and with the text that picture was `sent` with. */
function landed(shot: Shot, sent: Shot, record: CreationRecord): Shot {
    const photo = {
        image: toCreation(record),
        file: record.image,
        card: sent.card,
        scene: sent.scene,
    }

    return { ...shot, status: 'idle', editing: false, photo }
}

/** One shot, start to finish, landing in whatever the set looks like by then. */
function useRenderShot<Set extends ShotSet>(
    { changeShot, setRef }: SetState<Set>,
    plan: RenderPlan<Set>,
) {
    const { start } = useGeneration()
    const { connectedProviders } = useKeys()
    const latest = useRef({ connectedProviders, plan })

    // Before any ordinary effect, because connecting a key starts what was
    // waiting for it from one, and that run has to see the new key.
    useLayoutEffect(() => {
        latest.current = { connectedProviders, plan }
    }, [connectedProviders, plan])

    return useCallback(
        async (shot: Shot, set: Set) => {
            const { model, onLanded, request } = latest.current.plan
            const offer = bestOffer(model, latest.current.connectedProviders)
            const result = await start({
                ...offer,
                ...(await request(shot, set)),
                origin: 'templates',
                settings: templateSettings(offer.model, shot.card.ratio),
            })
            const record = 'error' in result ? undefined : result.records[0]

            // A new set replaced this one while it rendered; the picture is in the gallery.
            if (setRef.current?.shots.some((current) => current.id === shot.id) !== true) {
                return
            }

            changeShot(shot.id, (current) =>
                record ? landed(current, shot, record) : idle(current),
            )

            if (record !== undefined) {
                onLanded?.(shot)
            }
        },
        [changeShot, setRef, start],
    )
}

/** Starts queued shots while fewer than `MAX_RENDERS` are in flight. */
function usePump<Set extends ShotSet>(
    { changeShot, setRef }: SetState<Set>,
    renderShot: (shot: Shot, set: Set) => Promise<void>,
    queue: MutableRefObject<string[]>,
) {
    const active = useRef(0)

    const pump = useCallback(() => {
        while (active.current < MAX_RENDERS) {
            const id = queue.current.shift()

            if (id === undefined) {
                return
            }

            const current = setRef.current
            const shot = current?.shots.find((candidate) => candidate.id === id)

            if (current !== null && shot?.status === 'queued') {
                active.current += 1
                changeShot(id, (queued) => ({ ...queued, status: 'rendering' }))
                void renderShot(shot, current).finally(() => {
                    active.current -= 1
                    pump()
                })
            }
        }
    }, [changeShot, queue, renderShot, setRef])

    return pump
}

/** A queue of shot ids, rendered a few at a time in the order they were asked for. */
export function useRenderQueue<Set extends ShotSet>(state: SetState<Set>, plan: RenderPlan<Set>) {
    const { change } = state
    const queue = useRef<string[]>([])
    const pump = usePump(state, useRenderShot(state, plan), queue)

    const enqueue = useCallback(
        (ids: readonly string[]) => {
            change((current) => ({
                ...current,
                shots: current.shots.map((shot) =>
                    ids.includes(shot.id) ? { ...shot, status: 'queued' } : shot,
                ),
            }))
            queue.current.push(...ids)
            pump()
        },
        [change, pump],
    )

    /** Forgets what hasn't started. What is rendering finishes into the gallery. */
    const drop = useCallback(() => {
        queue.current = []
    }, [])

    return { enqueue, drop }
}
