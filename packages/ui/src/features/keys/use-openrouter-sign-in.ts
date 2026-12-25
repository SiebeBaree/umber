import { useState } from 'react'

import { useAttempt } from '../../lib/use-attempt'
import { useHost } from '../host/host-context'
import { API_KEY, findKeyProvider } from './key-providers'
import { useConnectCheck, type OnSaved } from './use-connect-check'

const OPENROUTER = findKeyProvider('openrouter')

/**
 * Signing in at OpenRouter, which hands the app a key of its own. The browser has
 * the next move, and a tab that was closed never answers, so it can be called off
 * and started over: only the last one counts. Without a shell to sign in through
 * it opens the page where keys are made.
 */
export function useOpenRouterSignIn(onSaved?: OnSaved) {
    const { signInToOpenRouter } = useHost()
    const { check, connect, connectAnyway, fail, reset } = useConnectCheck(onSaved)
    const [isWaiting, setWaiting] = useState(false)
    const begin = useAttempt()

    const cancel = () => {
        begin()
        setWaiting(false)
        reset()
    }

    const signIn = async () => {
        if (signInToOpenRouter === undefined) {
            window.open(OPENROUTER.consoleUrl, '_blank', 'noreferrer')

            return
        }

        const isLatest = begin()
        reset()
        setWaiting(true)

        const key = await signInToOpenRouter().catch(() => null)

        if (!isLatest()) {
            return
        }

        setWaiting(false)

        if (key === null) {
            fail('OpenRouter gave no key. Try again.')
        } else {
            await connect(OPENROUTER, { [API_KEY]: key })
        }
    }

    return { isWaiting, signIn, cancel, check, connectAnyway }
}
