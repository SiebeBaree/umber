import { UMBER_MARK } from '@umber/brand'
import { useState } from 'react'

import { Button, LinkButton } from '../../components/ui/button'
import { cn } from '../../lib/cn'
import { useHost } from '../host/host-context'
import { useProfile } from '../profile/use-profile'
import type { UpdateStatus } from '../updates/checker'
import { useUpdates } from '../updates/updates-context'
import { EraseRow } from './erase-row'
import { FolderRow } from './folder-row'
import { Column, Row } from './rows'

const SOURCE = 'https://github.com/SiebeBaree/umber'

/** The name New greets someone by. An empty one is forgotten. */
function NameRow() {
    const { clear, name, setName } = useProfile()
    const [typed, setTyped] = useState('')
    const stored = name ?? ''

    return (
        <Row title="Your name">
            <input
                aria-label="Your name"
                autoComplete="off"
                className="-me-3 h-9 w-65 rounded-control px-3 text-end hover:bg-fill focus:bg-fill"
                maxLength={30}
                onChange={({ target: { value } }) => {
                    setTyped(value)

                    if (value.trim() === '') {
                        clear()
                    } else {
                        setName(value.trim())
                    }
                }}
                onKeyDown={({ currentTarget, key }) => {
                    if (key === 'Enter') {
                        currentTarget.blur()
                    }
                }}
                placeholder="Type your name"
                spellCheck={false}
                // The space before a second name is not stored, but it has to show.
                value={typed.trim() === stored ? typed : stored}
            />
        </Row>
    )
}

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
    const { library, version } = useHost()

    return (
        <Column>
            <NameRow />
            {library === undefined ? null : <FolderRow library={library} />}
            {version === undefined ? null : <VersionRow version={version} />}
            <EraseRow />
            <div className="grid justify-items-center gap-3 pt-14">
                <img alt="" className="size-10" draggable={false} src={UMBER_MARK} />
                <p className="text-soft">Umber is free and open source.</p>
                <LinkButton href={SOURCE}>Source code</LinkButton>
            </div>
        </Column>
    )
}
