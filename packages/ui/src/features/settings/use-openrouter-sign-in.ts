import { useCallback, useRef, useState } from 'react'

import { useHost } from '../host/host-context'
import { findKeyProvider } from './key-providers'
import type { ConnectCheck } from './use-connect-check'

const OPENROUTER = findKeyProvider('openrouter')

/**
 * Signing in at OpenRouter, which hands the app a key of its own. The browser
 * has the next move, and a tab that was closed never answers. So the button
 * keeps working: another press starts over, and only the last one counts.
 * Without a shell to sign in through it opens the page where keys are made.
 */
export function useOpenRouterSignIn({ connect, fail, reset }: ConnectCheck) {
    const { signInToOpenRouter } = useHost()
    const [waiting, setWaiting] = useState(false)
    const latest = useRef(0)

    const signIn = useCallback(async () => {
        if (signInToOpenRouter === undefined) {
            window.open(OPENROUTER.console.url, '_blank', 'noreferrer')

            return
        }

        latest.current += 1

        const attempt = latest.current
        reset()
        setWaiting(true)

        try {
            const key = await signInToOpenRouter()

            if (attempt === latest.current) {
                setWaiting(false)
                await connect(OPENROUTER, { [OPENROUTER.fields[0].id]: key })
            }
        } catch {
            if (attempt === latest.current) {
                setWaiting(false)
                fail('OpenRouter gave no key. Try again.')
            }
        }
    }, [connect, fail, reset, signInToOpenRouter])

    return { waiting, signIn }
}
