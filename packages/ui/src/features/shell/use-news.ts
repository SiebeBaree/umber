import { useEffect, useEffectEvent, useRef, useState } from 'react'

import { useGalleryView } from '../gallery/gallery-view'
import type { Creation } from '../gallery/records'
import { useGeneration } from '../generate/generation-context'
import type { FinishedJob, RunningJob } from '../generate/job'
import { useGo, type Where } from '../navigation/where'
import { PASSING_MS, useNotifications } from '../notifications/notifications-context'

/** Whether someone is looking at the place where these pictures come in. `shown` is what is on the wall. */
function isWatching(
    where: Where,
    { outputs, parentId, runId }: FinishedJob,
    shown: readonly Creation[],
): boolean {
    const isOpen = 'piece' in where && where.piece !== undefined && where.piece === parentId

    switch (where.page) {
        case 'gallery': {
            return where.piece === undefined
                ? outputs.every(({ id }) => shown.some((creation) => creation.id === id))
                : isOpen
        }
        case 'run': {
            return where.run === runId || isOpen
        }
        default: {
            return false
        }
    }
}

/** What came of a run, in a few words. */
function newsOf([first, ...rest]: readonly Creation[]): string {
    if (rest.length > 0) {
        return `${rest.length + 1} pictures are ready`
    }

    return first?.kind === 'video' ? 'Your video is ready' : 'Your picture is ready'
}

/** What is being made right now, in as few. */
function workOf(running: readonly RunningJob[]): string {
    const count = running.reduce((sum, job) => sum + job.count, 0)

    if (count > 1) {
        return `Making ${count} ${running.every(({ kind }) => kind === 'video') ? 'videos' : 'pictures'}`
    }

    return running[0]?.kind === 'video' ? 'Making your video' : 'Making your picture'
}

/** Tells about every run that was going and is not any more. */
function useEnded(running: readonly string[], tell: (run: string) => void) {
    const before = useRef(running)
    const now = running.join(' ')
    const compare = useEffectEvent(() => {
        for (const run of new Set(before.current)) {
            if (!running.includes(run)) {
                tell(run)
            }
        }

        before.current = running
    })

    useEffect(() => {
        compare()
    }, [now])
}

export interface News {
    /** There is something new in the gallery, until someone goes there. */
    readonly isInGallery: boolean
    /** How it goes, for whoever has the page read out loud and cannot see a picture come in. */
    readonly spoken: string
}

/** Follows every run. Whoever went on with something else gets a notice when one is done. */
export function useNews(where: Where): News {
    const { jobs } = useGeneration()
    const { shown } = useGalleryView()
    const { notify } = useNotifications()
    const go = useGo()
    const [isInGallery, setInGallery] = useState(false)
    const [ended, setEnded] = useState('')
    const running = jobs.filter((job) => job.status === 'running')

    if (isInGallery && where.page === 'gallery') {
        setInGallery(false)
    }

    const runs = running.map(({ runId }) => runId)

    useEnded(runs, (run) => {
        const done = jobs.filter(
            (job): job is FinishedJob => job.status === 'done' && job.runId === run,
        )
        const made = done.flatMap(({ outputs }) => outputs)
        const [first] = made
        const isSeen = done.every((job) => isWatching(where, job, shown))

        // A notice is read out loud by itself.
        setEnded(first !== undefined && isSeen ? newsOf(made) : '')

        if (first === undefined || isSeen) {
            return
        }

        const open = () => {
            setInGallery(false)
            go.to(
                first.parentId === undefined
                    ? { page: 'run', run, ...(made.length === 1 && { piece: first.id }) }
                    : { page: 'gallery', piece: first.id },
            )
        }

        setInGallery(true)
        notify({
            title: newsOf(made),
            lifetime: PASSING_MS,
            picture: first,
            action: { label: 'Open', run: open },
        })
    })

    return { isInGallery, spoken: running.length === 0 ? ended : workOf(running) }
}
