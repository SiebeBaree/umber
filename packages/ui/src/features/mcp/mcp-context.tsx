import { useEffect, useRef, useState, type ReactNode } from 'react'

import { requiredContext } from '../../lib/required-context'
import { usePushedStatus } from '../../lib/use-pushed-status'
import { useGeneration } from '../generate/generation-context'
import { useKeys } from '../keys/keys-context'
import type { AnsweredQuestion, McpBridge, McpSettings, McpStatus, SpendAnswer } from './contract'
import { serveMcp } from './service'
import { SpendQuestionDialog } from './spend-question-dialog'

interface McpApi {
    /** Undefined outside the desktop app, where agents have nothing to connect to. */
    readonly bridge: McpBridge | undefined
    readonly status: McpStatus | null
    readonly busy: boolean
    readonly error: string | null
    readonly update: (patch: Partial<McpSettings>) => void
    /** Resolves with false, and changes nothing, while an agent still has something being made. */
    readonly reset: () => Promise<boolean>
}

const [McpContext, useMcp] = requiredContext<McpApi>('the agents')

export { useMcp }

function useMcpHandler(bridge: McpBridge | undefined) {
    const keys = useKeys()
    const generation = useGeneration()
    const current = useRef({ keys, generation })
    useEffect(() => {
        current.current = { keys, generation }
    }, [keys, generation])
    useEffect(
        () =>
            bridge?.handle((request) =>
                serveMcp(request, current.current.keys, current.current.generation),
            ),
        [bridge],
    )
}

interface McpProviderProps {
    readonly bridge: McpBridge | undefined
    readonly children: ReactNode
}

export function McpProvider({ bridge, children }: McpProviderProps) {
    const { isUnreadable, status } = usePushedStatus(bridge)
    const [busy, setBusy] = useState(false)
    const [failure, setFailure] = useState<string | null>(null)
    useMcpHandler(bridge)

    const update = async (patch: Partial<McpSettings>) => {
        if (bridge === undefined || busy) {
            return
        }

        setBusy(true)
        setFailure(null)

        try {
            await bridge.update(patch)
        } catch {
            setFailure('Umber could not change that. Try again.')
        }

        setBusy(false)
    }

    const api: McpApi = {
        bridge,
        status,
        busy,
        error: isUnreadable ? 'Umber could not read these settings.' : failure,
        update: (patch) => void update(patch),
        reset: async () => (await bridge?.reset()) ?? true,
    }

    const answer = (question: AnsweredQuestion, value: SpendAnswer) => {
        // Unanswered, the question stays up and turns into a no by itself.
        void bridge?.answer(question, value).catch(() => null)
    }

    return (
        <McpContext value={api}>
            {children}
            <SpendQuestionDialog onAnswer={answer} question={status?.question ?? null} />
        </McpContext>
    )
}
