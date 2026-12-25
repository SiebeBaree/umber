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
function Checking({ provider: { id, name } }: { readonly provider: KeyProvider }) {
    const [isSlow, setSlow] = useState(false)

    useEffect(() => {
        const timer = setTimeout(setSlow, NEW_KEY_AFTER_MS, true)

        return () => clearTimeout(timer)
    }, [])

    return isSlow && id === 'google'
        ? 'A new Google key can take a minute.'
        : `Checking your ${name} key`
}

/** The one line under a key: that it is being checked, or what is wrong with it. */
export function CheckLine({
    check,
    className,
    connectAnyway,
}: Pick<ConnectCheck, 'check' | 'connectAnyway'> & { readonly className?: string }) {
    if (check.phase === 'idle') {
        return null
    }

    const isFailed = check.phase === 'failed'

    return (
        <p
            className={cn('py-2', isFailed ? 'text-danger' : 'text-soft', className)}
            role={isFailed ? 'alert' : 'status'}
        >
            {check.phase === 'checking' ? <Checking provider={check.provider} /> : check.message}{' '}
            {check.phase === 'unverified' ? (
                <button
                    className="font-semibold text-accent hover:text-accent-strong"
                    onClick={connectAnyway}
                    type="button"
                >
                    Connect anyway
                </button>
            ) : null}
        </p>
    )
}
