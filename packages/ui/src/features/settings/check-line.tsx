import { cn } from '../../lib/cn'
import type { ConnectCheck } from './use-connect-check'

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
            {check.phase === 'checking' ? `Checking your ${check.name} key` : check.message}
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
