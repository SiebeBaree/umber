import { UMBER_MARK } from '@umber/brand'

import { Button, LinkButton } from '../../components/ui/button'
import { cn } from '../../lib/cn'
import { useHost } from '../host/host-context'
import type { UpdateStatus } from '../updates/checker'
import { useUpdates } from '../updates/updates-context'
import { AnalyticsRow } from './analytics-row'
import { EraseRow } from './erase-row'
import { FolderRow } from './folder-row'
import { Column, Row } from './rows'

const SOURCE = 'https://github.com/SiebeBaree/umber'

function updateWords(status: UpdateStatus): string | undefined {
    switch (status.state) {
        case 'idle': {
            return undefined
        }
        case 'checking': {
            return 'Looking for a newer one'
        }
        case 'downloading': {
            return `${status.latestVersion} is on its way, ${status.percent}%`
        }
        case 'ready': {
            return `${status.latestVersion} is ready`
        }
        case 'installing': {
            return 'Restarting'
        }
        case 'error': {
            return status.message
        }
    }
}

function VersionRow({ version }: { readonly version: string }) {
    const { restart, retry, status } = useUpdates()

    return (
        <Row detail={updateWords(status)} title={`Umber ${version}`}>
            {status.state === 'error' ? (
                <Button onClick={retry}>Try again</Button>
            ) : (
                <LinkButton
                    className={cn(status.state !== 'ready' && '-me-3')}
                    href={`${SOURCE}/releases`}
                    look="quiet"
                >
                    What’s new
                </LinkButton>
            )}
            {status.state === 'ready' ? (
                <Button look="accent" onClick={restart}>
                    Restart to update
                </Button>
            ) : null}
        </Row>
    )
}

export function GeneralTab() {
    const { analytics, library, version } = useHost()

    return (
        <Column>
            {library === undefined ? null : <FolderRow library={library} />}
            {version === undefined ? null : <VersionRow version={version} />}
            {analytics === undefined ? null : <AnalyticsRow analytics={analytics} />}
            <EraseRow />
            <div className="grid justify-items-center gap-3 pt-14">
                <img alt="" className="size-10" draggable={false} src={UMBER_MARK} />
                <p className="text-soft">Umber is free and open source.</p>
                <LinkButton href={SOURCE}>Source code</LinkButton>
            </div>
        </Column>
    )
}
