import { useGeneration } from '../generate/generation-context'
import type { RunningJob } from '../generate/job'
import { mayStillCharge } from '../generate/paid-words'
import { PASSING_MS, useNotifications, type Notice } from '../notifications/notifications-context'
import type { Sendable, Sending } from './use-send'

type Jobs = readonly [RunningJob, ...RunningJob[]]

interface Stop {
    /** What the bar was sent for and is still being made. Empty once there is something new in it. */
    readonly jobs: readonly RunningJob[]
    /** Brings the words back. Returns what the notice offers. */
    readonly onStop: (stopped: Jobs) => Notice['action']
}

/** Sending that can be called off. While it can, Enter sends nothing: it would pay for the same words again. */
export function useStoppable(sending: Sending, { jobs, onStop }: Stop): Sendable {
    const { stop } = useGeneration()
    const { notify } = useNotifications()
    const [first, ...others] = jobs

    if (first === undefined) {
        return { ...sending, stop: undefined }
    }

    return {
        blocker: sending.blocker,
        send: () => {},
        stop: () => {
            const action = onStop([first, ...others])

            stop(jobs)
            notify({
                title: 'Stopped',
                body: mayStillCharge(jobs),
                action,
                lifetime: PASSING_MS,
            })
        },
    }
}
