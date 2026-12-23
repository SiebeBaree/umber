import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react'

import { useHost } from '../host/host-context'
import { useKeys } from '../keys/keys-context'
import { useFolderCopies } from '../library/use-folder-copies'
import { useNotifications } from '../notifications/notifications-context'
import { newJob, pruned, type GenerationJob, type StartInput } from './job'
import { isLastTry, listPendingRuns } from './pending-runs'
import { launchRun, type RunInput } from './run'

/**
 * Every generation of this session and its outcome, shared app-wide: the
 * create page stacks its own oldest to newest above the composer, and the
 * gallery mirrors every one still working as pending tiles. Templates runs pass
 * through while they render and leave once they land. Runs are independent —
 * sending a prompt never waits on the run before it.
 */

export type { GenerationJob, StartInput } from './job'

export interface GenerationApi {
    /** Every run of this session still on the stage, oldest first. */
    readonly jobs: readonly GenerationJob[]
    /** How many runs are in flight right now. */
    readonly running: number
    readonly start: (input: StartInput) => ReturnType<typeof launchRun>
    /** Clears every run that has landed, leaving the ones still working. */
    readonly clearFinished: () => void
    /** Clears the whole stage, in flight or not. Runs still in flight then finish without saving. */
    readonly clear: () => void
}

const GenerationContext = createContext<GenerationApi | null>(null)

type HeldUrls = Map<string, readonly string[]>

/** Releases the files of every run that is no longer on the stage. */
function releaseGone(held: HeldUrls, kept: ReadonlySet<string>) {
    for (const [jobId, urls] of held) {
        if (kept.has(jobId)) {
            continue
        }

        for (const url of urls) {
            URL.revokeObjectURL(url)
        }

        held.delete(jobId)
    }
}

/** Leaving the app is the one moment every run is over at once. */
function useReleaseOnUnmount(held: HeldUrls) {
    useEffect(
        () => () => {
            releaseGone(held, new Set())
        },
        [held],
    )
}

/**
 * The stage, and the object URLs its runs hold.
 *
 * The list lives in a ref as well as in state, because runs land out of order
 * and each has to see what the others have already done — and because a run's
 * files are released the moment it leaves the stage, which is a decision only
 * the up-to-date list can make.
 */
function useJobs() {
    const [jobs, setJobs] = useState<readonly GenerationJob[]>([])
    const jobsRef = useRef<readonly GenerationJob[]>([])
    const urlsRef = useRef<HeldUrls>(new Map())

    const commit = useCallback((next: readonly GenerationJob[]) => {
        releaseGone(urlsRef.current, new Set(next.map((job) => job.id)))
        jobsRef.current = next
        setJobs(next)
    }, [])

    const adopt = useCallback((jobId: string, urls: readonly string[]) => {
        urlsRef.current.set(jobId, urls)

        // The run was cleared while it worked; nothing will ever show these.
        releaseGone(urlsRef.current, new Set(jobsRef.current.map((job) => job.id)))
    }, [])

    useReleaseOnUnmount(urlsRef.current)

    return { jobs, jobsRef, commit, adopt }
}

/**
 * "1 of 2 images came out". Only image runs ask for more than one output, so
 * there is no video wording to reach here.
 */
function shortfallTitle(job: GenerationJob, made: number): string {
    return `${made} of ${job.count} images came out`
}

/** What to call a run that produced nothing at all. */
function failureTitle(job: GenerationJob): string {
    if (job.kind === 'video') {
        return 'Your video didn’t come out'
    }

    return job.count > 1 ? 'Your images didn’t come out' : 'Your image didn’t come out'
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
    return job.status === 'running' && job.resumable === true
        ? 'The clip comes back when you reopen Umber.'
        : 'Download what you want to keep before you close Umber.'
}

/**
 * The stage once a run has landed. Templates keeps the files it was handed and
 * shows them itself, so its runs leave. A run cleared while it worked has no
 * place to land and is simply dropped.
 */
function landed(jobs: readonly GenerationJob[], outcome: GenerationJob) {
    return outcome.origin === 'templates'
        ? jobs.filter((job) => job.id !== outcome.id)
        : jobs.map((job) => (job.id === outcome.id ? outcome : job))
}

/** Marks a run its provider has accepted, which a restart can pick up again. */
function accepted(jobs: readonly GenerationJob[], id: string) {
    return jobs.map((job) =>
        job.id === id && job.status === 'running' ? { ...job, resumable: true } : job,
    )
}

/** Puts a run in flight and follows it until it lands. */
function useLaunch({ adopt, commit, jobsRef }: Omit<ReturnType<typeof useJobs>, 'jobs'>) {
    const keys = useKeys()
    const { notify } = useNotifications()
    const copyToFolder = useFolderCopies()

    return useCallback(
        (input: RunInput) => {
            const { job } = input

            commit(pruned([...jobsRef.current, job]))

            return launchRun(input, keys.credentials, {
                accepted: () => {
                    commit(accepted(jobsRef.current, job.id))
                },
                settle: ({ failures, outcome, persisted }) => {
                    const ended = jobsRef.current.find(({ id }) => id === job.id)
                    adopt(
                        job.id,
                        outcome.outputs.map((output) => output.url),
                    )
                    commit(landed(jobsRef.current, outcome))

                    // Some of what was asked for landed and some did not. The
                    // stage shows what there is — one picture where two were
                    // asked for — and the notice accounts for the difference.
                    if (failures.length > 0) {
                        notify(shortfallTitle(job, outcome.outputs.length), reasonsOf(failures))
                    }

                    // A run that was erased while it worked is not meant to be there.
                    if (!persisted && ended !== undefined) {
                        notify('Not saved to your gallery', unsavedAdvice(ended))
                    }
                },
                // Nothing came of it, so the run leaves the stage rather than
                // holding a slot open for an apology.
                fail: (reason) => {
                    commit(jobsRef.current.filter((current) => current.id !== job.id))
                    notify(failureTitle(job), reason)
                },
                onPersisted: copyToFolder,
                wanted: () => jobsRef.current.some((current) => current.id === job.id),
            })
        },
        [adopt, commit, copyToFolder, jobsRef, keys, notify],
    )
}

/**
 * Picks up the clips that were still rendering when Umber last quit. Each key
 * brings back its own, when Umber starts and when it is connected later on.
 */
function useResume(
    launch: (input: RunInput) => unknown,
    jobsRef: ReturnType<typeof useJobs>['jobsRef'],
) {
    const { connections } = useKeys()
    const seen = useRef<typeof connections>([])

    useEffect(() => {
        const added = connections.filter((connection) => !seen.current.includes(connection))
        seen.current = connections

        if (added.length === 0) {
            return
        }

        const resume = async () => {
            for (const { id, job, ticket } of await listPendingRuns()) {
                const payable = added.some(({ providerId }) => providerId === job.via)

                // One that is on the stage is already being waited for.
                if (payable && !jobsRef.current.some((current) => current.id === id)) {
                    const resumed = { ...job, startedAt: undefined, resumable: true }
                    const files = { references: [] }
                    launch({ job: resumed, files, ticket, lastTry: isLastTry(job) })
                }
            }
        }

        // An unreadable database has nothing to pick up.
        void resume().catch(() => null)
    }, [connections, jobsRef, launch])
}

/** Keeps the shell informed of the runs that quitting would lose. */
function useReportRunsAtRisk(jobs: readonly GenerationJob[]) {
    const { onRunsAtRisk } = useHost()
    const atRisk = jobs.filter((job) => job.status === 'running' && job.resumable !== true).length

    useEffect(() => {
        onRunsAtRisk?.(atRisk)
    }, [atRisk, onRunsAtRisk])
}

export function GenerationProvider({ children }: { readonly children: ReactNode }) {
    const { adopt, commit, jobs, jobsRef } = useJobs()
    const launch = useLaunch({ adopt, commit, jobsRef })
    useResume(launch, jobsRef)
    useReportRunsAtRisk(jobs)

    const start = useCallback(
        (input: StartInput) => launch({ job: newJob(input), files: input }),
        [launch],
    )

    // A run still working keeps its place: its skeletons are the only sign it
    // is happening, and clearing the clutter should not take that with it.
    const clearFinished = useCallback(() => {
        commit(jobsRef.current.filter((job) => job.status === 'running'))
    }, [commit, jobsRef])

    const clear = useCallback(() => {
        commit([])
    }, [commit])

    const running = jobs.filter((job) => job.status === 'running').length

    const value = useMemo<GenerationApi>(
        () => ({ jobs, running, start, clearFinished, clear }),
        [jobs, running, start, clearFinished, clear],
    )

    return <GenerationContext.Provider value={value}>{children}</GenerationContext.Provider>
}

export function useGeneration(): GenerationApi {
    const api = useContext(GenerationContext)

    if (api === null) {
        throw new Error('useGeneration must be used inside a GenerationProvider')
    }

    return api
}
