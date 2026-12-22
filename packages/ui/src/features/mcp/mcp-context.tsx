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

import { useGeneration } from '../generate/generation-context'
import { useKeys } from '../keys/keys-context'
import type { AnsweredQuestion, McpBridge, McpSettings, McpStatus, SpendAnswer } from './contract'
import { serveMcp } from './service'
import { SpendQuestionDialog } from './spend-question-dialog'

interface McpContextValue {
    /** Undefined outside the desktop app, where agents have nothing to connect to. */
    readonly bridge: McpBridge | undefined
    readonly status: McpStatus | null
    readonly busy: boolean
    readonly error: string | null
    readonly update: (patch: Partial<McpSettings>) => void
    readonly reset: () => Promise<void>
}

const McpContext = createContext<McpContextValue | null>(null)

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

/** The shell's status, read once and then pushed on every change. */
function useBridgeStatus(bridge: McpBridge | undefined) {
    const [status, setStatus] = useState<McpStatus | null>(null)
    const [error, setError] = useState<string | null>(null)
    useEffect(() => {
        if (bridge === undefined) return
        let active = true
        const unsubscribe = bridge.onStatus(setStatus)
        const load = async () => {
            try {
                const next = await bridge.status()
                if (active) setStatus(next)
            } catch {
                if (active) setError('Could not read the MCP settings.')
            }
        }
        void load()
        return () => {
            active = false
            unsubscribe()
        }
    }, [bridge])
    return { status, setStatus, error, setError }
}

export function McpProvider({
    bridge,
    children,
}: {
    readonly bridge: McpBridge | undefined
    readonly children: ReactNode
}) {
    const { error, setError, setStatus, status } = useBridgeStatus(bridge)
    const [busy, setBusy] = useState(false)
    useMcpHandler(bridge)
    const update = useCallback(
        (patch: Partial<McpSettings>) => {
            if (bridge === undefined || busy) return
            setBusy(true)
            setError(null)
            void bridge
                .update(patch)
                .then(setStatus)
                .catch(() => setError('Could not change the MCP settings. Try again.'))
                .finally(() => setBusy(false))
        },
        [bridge, busy, setError, setStatus],
    )
    const reset = useCallback(async () => {
        if (bridge !== undefined) setStatus(await bridge.reset())
    }, [bridge, setStatus])
    const answer = useCallback(
        (question: AnsweredQuestion, value: SpendAnswer) => {
            // Unanswered, the question stays up and turns into a no by itself.
            void bridge?.answer(question, value).catch(() => null)
        },
        [bridge],
    )
    const value = useMemo(
        () => ({ bridge, status, busy, error, update, reset }),
        [bridge, status, busy, error, update, reset],
    )
    return (
        <McpContext.Provider value={value}>
            {children}
            <SpendQuestionDialog onAnswer={answer} question={status?.question ?? null} />
        </McpContext.Provider>
    )
}

export function useMcp() {
    const value = useContext(McpContext)
    if (value === null) throw new Error('useMcp requires McpProvider')
    return value
}
