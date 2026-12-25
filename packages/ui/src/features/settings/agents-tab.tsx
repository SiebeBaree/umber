import { Switch } from '../../components/ui/switch'
import { Tabs } from '../../components/ui/tabs'
import { cn } from '../../lib/cn'
import type { AgentAccess, McpBridge, McpStatus } from '../mcp/contract'
import { useMcp } from '../mcp/mcp-context'
import { AgentAppRows } from './agent-app-rows'
import { Column, Group, Note, Row } from './rows'
import { SpendingLimits } from './spending-limits'

const KINDS = [
    { value: 'images', label: 'Pictures' },
    { value: 'videos', label: 'Videos' },
    { value: 'both', label: 'Both' },
] as const satisfies readonly { readonly value: AgentAccess; readonly label: string }[]

function Settings({ bridge, status }: { readonly bridge: McpBridge; readonly status: McpStatus }) {
    const { busy, error, update } = useMcp()
    const { access, enabled, limits, url } = status
    const problem = error ?? status.error

    return (
        <Column>
            <Row title="Let agents on this computer use Umber">
                <Switch
                    checked={enabled}
                    disabled={busy}
                    label="Let agents on this computer use Umber"
                    onChange={(next) => update({ enabled: next })}
                />
            </Row>
            {problem === null ? null : (
                <p className="pt-3 text-danger" role="alert">
                    {problem}
                </p>
            )}
            <div
                className={cn('transition-opacity duration-200', !enabled && 'opacity-40')}
                inert={!enabled}
            >
                <AgentAppRows bridge={bridge} url={url} />
                <Group title="What they can make">
                    <Tabs
                        label="What agents can make"
                        onChange={(next) => update({ access: next })}
                        tabs={KINDS}
                        value={access}
                    />
                </Group>
                <Group title="Spending limits">
                    <SpendingLimits limits={limits} onChange={(next) => update({ limits: next })} />
                </Group>
                <Note>An agent stops when a limit is reached and tells you why.</Note>
            </div>
        </Column>
    )
}

export function AgentsTab() {
    const { bridge, error, status } = useMcp()

    if (bridge === undefined || (status === null && error !== null)) {
        return (
            <Column>
                <Note>{error ?? 'Agents can only reach the desktop app.'}</Note>
            </Column>
        )
    }

    return status === null ? null : <Settings bridge={bridge} status={status} />
}
