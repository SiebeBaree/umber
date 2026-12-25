import { useEffect, useState } from 'react'

import { cn } from '../../lib/cn'
import type { KeyProvider } from './key-providers'
import type { ConnectCheck } from './use-connect-check'

/** Longer than checking a key that works takes. */
const NEW_KEY_AFTER_MS = 4000

/**
 * Google refuses a key it just made until it has switched it on, and the check
 * waits for that. The line says so before anyone thinks it hangs.
 */
function Checking({ provider }: { readonly provider: KeyProvider }) {
    const [waiting, setWaiting] = useState(false)

    useEffect(() => {
        if (provider.id !== 'google') {
            return
        }

        const timer = setTimeout(() => {
            setWaiting(true)
        }, NEW_KEY_AFTER_MS)

        return () => {
            clearTimeout(timer)
        }
    }, [provider.id])

    return waiting ? 'A new Google key can take a minute.' : `Checking your ${provider.name} key`
}

/** The one line under a key field: that it is being checked, or what is wrong with it. */
export function CheckLine({ check, connectAnyway }: Pick<ConnectCheck, 'check' | 'connectAnyway'>) {
    if (check.phase === 'idle') {
        return null
    }

    const failed = check.phase === 'failed'

    return (
        <p
            className={cn(
                'mt-2 text-[13px] leading-relaxed',
                failed ? 'text-rose-700' : 'text-muted',
            )}
            role={failed ? 'alert' : 'status'}
        >
            {check.phase === 'checking' ? <Checking provider={check.provider} /> : check.message}
            {check.phase === 'unverified' ? (
                <button
                    className="ms-1.5 cursor-pointer rounded font-medium text-ink underline-offset-2 outline-none hover:underline focus-visible:outline-2 focus-visible:outline-accent"
                    onClick={connectAnyway}
                    type="button"
                >
                    Connect anyway
                </button>
            ) : null}
        </p>
    )
}
