import { useEffect, useEffectEvent, useRef, useState } from 'react'

import { useWhen } from '../../lib/use-when'
import { isChoosing } from '../bar/is-choosing'
import { useCreate } from '../create/create-context'
import { useGallery } from '../gallery/gallery-context'
import { useGalleryView } from '../gallery/gallery-view'
import type { Creation } from '../gallery/records'
import { runningFor, runSlots, type Slot } from '../gallery/slots'
import { runOf, versionsOf } from '../gallery/versions'
import { useGeneration } from '../generate/generation-context'
import type { RunningJob } from '../generate/job'
import { useGo, useIsSheetUp, type Where } from '../navigation/where'

/** A page a picture can be open on. */
export type Around = Extract<Where, { readonly page: 'gallery' | 'run' }>

export interface Piece {
    /** Oldest first. */
    readonly versions: readonly Creation[]
    /** Everything its run made, itself included. Just the one when it was made alone. */
    readonly siblings: readonly Slot[]
    /** Every change that is being made, whichever version it was asked of. */
    readonly changes: readonly RunningJob[]
    readonly show: (creation: Creation | undefined) => void
    /** To the one before or after it. */
    readonly walk: (by: -1 | 1) => void
    /** To an older or a newer version. */
    readonly turn: (by: -1 | 1) => void
    readonly remove: () => void
}

/** Whether a change was asked of this very version. */
export function isAbout({ parentId }: RunningJob, { id }: Creation): boolean {
    return parentId === id
}

/** Shows a change of this version as soon as it is there, unless someone is busy with the next one already. */
function useLanding(
    creation: Creation,
    changes: readonly RunningJob[],
    show: (creation: Creation | undefined) => void,
) {
    const { jobs } = useGeneration()
    const draft = useCreate().draftAbout(creation)
    const awaited = useRef<readonly string[]>([])
    const running = changes.filter((job) => isAbout(job, creation)).map(({ id }) => id)
    const now = running.join(' ')

    const arrive = useEffectEvent(() => {
        const landed = jobs.find(({ id }) => awaited.current.includes(id) && !running.includes(id))

        if (landed?.status === 'done' && draft.isAsLeft(landed.runId) && !isChoosing()) {
            show(landed.outputs[0])
        }

        awaited.current = running
    })

    useEffect(() => {
        arrive()
    }, [now])
}

/** Deletes the open picture and shows what is next, or the page around it when there is nothing. */
function useRemoval(creation: Creation, show: (creation: Creation | undefined) => void) {
    const { kept, remove } = useGallery()
    const go = useGo()
    const [undone, setUndone] = useState<string>()

    // Taken back, it shows again to whoever still looks at the one after it.
    useWhen(
        kept.find(({ id }) => id === undone),
        (back) => {
            setUndone(undefined)
            show(back)
        },
    )

    return (next: Creation | undefined) => {
        remove([creation.id], () => setUndone(creation.id))

        if (next === undefined) {
            go.back()
        } else {
            show(next)
        }
    }
}

/**
 * The pictures next to an open one. On the gallery it goes on along the wall. A
 * run goes round, and a picture that was made alone goes on to the ones made
 * before it.
 */
function useBeside(creation: Creation, around: Around, siblings: readonly Slot[]) {
    const { kept } = useGallery()
    const { shown } = useGalleryView()
    const made = siblings.flatMap((slot) => slot.creation ?? [])
    const isRound = around.page === 'run' && made.length > 1
    const alone = around.page === 'run' ? kept : shown
    const path = isRound ? made : alone
    // A version that is not in it itself stands where an older one is.
    const older = versionsOf(creation, kept).toReversed()
    const here = [creation, ...older].find(({ id }) => path.some((each) => each.id === id))
    const at = path.findIndex(({ id }) => id === here?.id)

    return (by: -1 | 1): Creation | undefined => {
        if (at === -1) {
            return undefined
        }

        return isRound ? path[(at + by + path.length) % path.length] : path[at + by]
    }
}

/** An open picture among everything around it, and every way to another one. */
export function usePiece(creation: Creation, around: Around): Piece {
    const gallery = useGallery()
    const { jobs } = useGeneration()
    const go = useGo()
    const isUp = useIsSheetUp()

    const versions = versionsOf(creation, gallery.kept)
    const isVersion = (id: string | undefined) => versions.some((version) => version.id === id)
    const siblings = runSlots(runOf(creation, gallery), jobs, gallery).map((slot): Slot =>
        isVersion(slot.creation?.id) ? { key: slot.key, ratio: slot.ratio, creation } : slot,
    )
    const changes = runningFor(creation, jobs)
    const beside = useBeside(creation, around, siblings)

    const show = (next: Creation | undefined) => {
        if (isUp && next !== undefined) {
            const isInRun = around.page === 'run' && runOf(next, gallery) === around.run
            const place: Where = isInRun ? around : { page: 'gallery' }

            go.to({ ...place, piece: next.id }, { replace: true })
        }
    }
    const remove = useRemoval(creation, show)

    useLanding(creation, changes, show)

    return {
        versions,
        siblings,
        changes,
        show,
        walk: (by) => show(beside(by)),
        turn: (by) => show(versions[versions.indexOf(creation) + by]),
        remove: () => {
            const older = versions.findLast(({ id }) => id !== creation.id)
            const next = around.page === 'gallery' ? (beside(1) ?? beside(-1)) : undefined

            remove(older ?? next)
        },
    }
}
