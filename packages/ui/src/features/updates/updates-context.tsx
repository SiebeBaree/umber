import type { ReactNode } from 'react'

import { requiredContext } from '../../lib/required-context'
import { usePushedStatus } from '../../lib/use-pushed-status'
import { useNotifications } from '../notifications/notifications-context'
import { NO_UPDATES, NOTHING_NEW, type UpdateChecker, type UpdateStatus } from './checker'

interface UpdatesApi {
    readonly status: UpdateStatus
    readonly retry: () => void
    readonly restart: () => void
}

const [UpdatesContext, useUpdates] = requiredContext<UpdatesApi>('updates')

export { useUpdates }

interface UpdatesProviderProps {
    readonly children: ReactNode
    readonly checker?: UpdateChecker | undefined
}

export function UpdatesProvider({ checker = NO_UPDATES, children }: UpdatesProviderProps) {
    const { status } = usePushedStatus(checker)
    const { notify } = useNotifications()
    const failed = (title: string) => () => notify({ title, body: 'Try again in Settings.' })

    const api: UpdatesApi = {
        status: status ?? NOTHING_NEW,
        retry: () => void checker.check().catch(failed('Could not check for updates')),
        restart: () => void checker.install().catch(failed('Could not restart Umber')),
    }

    return <UpdatesContext value={api}>{children}</UpdatesContext>
}
