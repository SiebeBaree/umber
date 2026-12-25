import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'

import { requiredContext } from '../../lib/required-context'
import { useHost } from '../host/host-context'
import { useKeys } from '../keys/keys-context'
import { useFolderCopies } from '../library/use-folder-copies'
import { useNotifications, type Notice } from '../notifications/notifications-context'
import { markFresh } from '../pictures/fresh'
import { newJob, pruned, type FinishedJob, type GenerationJob, type StartInput } from './job'
import { isLastTry, listPendingRuns } from './pending-runs'
import { launchRun, type RunInput } from './run'

/**
 * Every job of this session and its outcome, shared app-wide. Jobs are
 * independent: sending a prompt never waits on the one before it.
 */

export type { GenerationJob, StartInput } from './job'

/** Called when a run makes nothing. What it returns is what the notice about it offers. */
type OnNothing = () => Notice['action']

export interface GenerationApi {
    /** Every job of this session, oldest first. */
    readonly jobs: readonly GenerationJob[]
    /** How many jobs are in flight right now. */
    readonly running: number
    readonly start: (input: StartInput, onNothing?: OnNothing) => ReturnType<typeof launchRun>
    /** Forgets every job, in flight or not. One still in flight then finishes without saving. */
    readonly clear: () => void
    /** Takes away the notices about runs that made nothing, for whoever starts another one. */
    readonly forgetFailures: () => void
}

const [GenerationContext, useGeneration] = requiredContext<GenerationApi>('generation')

export { useGeneration }

/**
 * The list. It lives in a ref as well as in state, because runs land out of order
 * and each has to see what the others have already done.
 */
function useJobs() {
    const [jobs, setJobs] = useState<readonly GenerationJob[]>([])
    const jobsRef = useRef(jobs)

    const commit = (next: readonly GenerationJob[]) => {
        jobsRef.current = next
        setJobs(next)
    }

    return { jobs, jobsRef, commit }
}

/**
 * "Nano Banana 3 made 1 of 2 pictures". It names the model, because several can
 * be busy with the same words. Only image runs ask for more than one output.
 */
function shortfallTitle({ count, modelName }: GenerationJob, made: number): string {
    return `${modelName} made ${made} of ${count} pictures`
}

/** What to call a run that produced nothing at all. */
function failureTitle({ count, kind, modelName }: GenerationJob): string {
    const wanted = kind === 'video' ? 'video' : 'picture'

    return `${modelName} made no ${count > 1 ? 'pictures' : wanted}`
}

/**
 * The reasons, as one paragraph. Four calls failing the same way is one thing
 * that went wrong, not four, so identical sentences collapse.
 */
function reasonsOf(failures: readonly string[]): string {
    return [...new Set(failures)].join(' ')
}

/** What to do about results the gallery could not take. Only a clip with a ticket comes back. */
function unsavedAdvice(job: GenerationJob): string {
    return job.resumable === true
        ? 'The video comes back when you reopen Umber.'
        : 'Save what you want to keep before you close Umber.'
}

/** The list with something new about a job. One cleared while it worked has no place in it any more. */
function updated(
    jobs: readonly GenerationJob[],
    id: string,
    news: FinishedJob | Pick<GenerationJob, 'resumable'>,
): readonly GenerationJob[] {
    return jobs.map((job) => (job.id === id ? { ...job, ...news } : job))
}

/** Says that a run came to nothing, until the next one makes that old news. */
function useFailures() {
    const { dismiss, notify } = useNotifications()
    const shown = useRef<readonly string[]>([])

    return {
        report: (job: GenerationJob, notice: Pick<Notice, 'action' | 'body'>) => {
            const id = notify({ title: failureTitle(job), ...notice })

            // One that offers something is never old news: it can be the only place that still has it.
            if (notice.action === undefined) {
                shown.current = [...shown.current, id]
            }
        },
        forget: () => {
            for (const notice of shown.current) {
                dismiss(notice)
            }

            shown.current = []
        },
    }
}

type Jobs = Pick<ReturnType<typeof useJobs>, 'commit' | 'jobsRef'>

/** Puts a run in flight and follows it until it lands. */
function useLaunch({ commit, jobsRef }: Jobs, report: ReturnType<typeof useFailures>['report']) {
    const { credentials } = useKeys()
    const { notify } = useNotifications()
    const copyToFolder = useFolderCopies()

    return (input: RunInput, onNothing?: OnNothing) => {
        const { job } = input

        commit(pruned([...jobsRef.current, job]))

        return launchRun(input, credentials, {
            accepted: () => {
                commit(updated(jobsRef.current, job.id, { resumable: true }))
            },
            settle: ({ failures, outcome }) => {
                const ended = jobsRef.current.find(({ id }) => id === job.id)
                markFresh(outcome.outputs.map(({ id }) => id))
                commit(updated(jobsRef.current, job.id, outcome))

                // A run that was erased while it worked is not meant to be there.
                if (ended === undefined) {
                    return
                }

                // Some of what was asked for landed and some did not. The
                // notice accounts for the difference.
                if (failures.length > 0) {
                    notify({
                        title: shortfallTitle(job, outcome.outputs.length),
                        body: reasonsOf(failures),
                    })
                }

                if (!outcome.isStored) {
                    notify({ title: 'Not saved to your gallery', body: unsavedAdvice(ended) })
                }
            },
            // Nothing came of it, so there is nothing to keep a place for.
            fail: (reason) => {
                commit(jobsRef.current.filter((current) => current.id !== job.id))
                report(job, { body: reason, action: onNothing?.() })
            },
            onStored: (records) => void copyToFolder(records),
            wanted: () => jobsRef.current.some((current) => current.id === job.id),
        })
    }
}

/**
 * Picks up the clips that were still rendering when Umber last quit. Each key
 * brings back its own, when Umber starts and when it is connected later on.
 */
function useResume(launch: (input: RunInput) => unknown, jobsRef: Jobs['jobsRef']) {
    const { connections } = useKeys()
    const seen = useRef<typeof connections>([])

    const resume = async (added: typeof connections) => {
        for (const { id, job, ticket } of await listPendingRuns()) {
            const payable = added.some(({ providerId }) => providerId === job.via)

            // One that is in the list is already being waited for.
            if (payable && !jobsRef.current.some((current) => current.id === id)) {
                launch({
                    job: {
                        ...job,
                        startedAt: undefined,
                        resumable: true,
                    },
                    files: { references: [] },
                    ticket,
                    lastTry: isLastTry(job),
                })
            }
        }
    }

    const onConnections = useEffectEvent(() => {
        const added = connections.filter((connection) => !seen.current.includes(connection))
        seen.current = connections

        if (added.length > 0) {
            // An unreadable database has nothing to pick up.
            resume(added).catch(() => null)
        }
    })

    useEffect(() => {
        onConnections()
    }, [connections])
}

/** Keeps the shell informed of the runs that quitting would lose: at work, or with nowhere to be kept. */
function useReportRunsAtRisk(jobs: readonly GenerationJob[]) {
    const { onRunsAtRisk } = useHost()
    const atRisk = jobs.filter(
        (job) => job.resumable !== true && (job.status === 'running' || !job.isStored),
    ).length

    useEffect(() => {
        onRunsAtRisk?.(atRisk)
    }, [atRisk, onRunsAtRisk])
}

export function GenerationProvider({ children }: { readonly children: ReactNode }) {
    const { commit, jobs, jobsRef } = useJobs()
    const failures = useFailures()
    const launch = useLaunch({ commit, jobsRef }, failures.report)
    useResume(launch, jobsRef)
    useReportRunsAtRisk(jobs)

    const api: GenerationApi = {
        jobs,
        running: jobs.filter((job) => job.status === 'running').length,
        start: (input, onNothing) => launch({ job: newJob(input), files: input }, onNothing),
        clear: () => commit([]),
        forgetFailures: failures.forget,
    }

    return <GenerationContext value={api}>{children}</GenerationContext>
}
