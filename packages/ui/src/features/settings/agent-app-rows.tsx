import { Plug, Terminal } from 'lucide-react'

import { Button } from '../../components/ui/button'
import type { AgentApp, McpBridge } from '../mcp/contract'
import { useAgentApps } from '../mcp/use-agent-apps'
import { BRIEF_MS, useNotifications } from '../notifications/notifications-context'
import { RemoveButton, Row } from './rows'

/** Enough for an agent to register Umber in whichever app it runs in. */
function setupFor(url: string): string {
    return `Add Umber, the picture and video app on this computer, as an MCP server named "umber". It is a Streamable HTTP server at ${url} and needs no authentication.

T3 Code: use your t3_mcp_server_update tool, or add the URL in Settings > Tools.
Claude Code: claude mcp add --transport http --scope user umber ${url}
Codex: codex mcp add umber --url ${url}

New sessions get the tools.`
}

interface AppRowProps {
    readonly app: AgentApp
    readonly disabled: boolean
    readonly onClick: () => void
}

function AppRow({ app, ...press }: AppRowProps) {
    return (
        <Row icon={<Terminal aria-hidden className="text-soft" size={19} />} title={app.name}>
            {app.connected ? (
                <>
                    <span className="text-soft">Connected</span>
                    <RemoveButton label={`Disconnect ${app.name}`} {...press} />
                </>
            ) : (
                <Button aria-label={`Connect ${app.name}`} {...press}>
                    Connect
                </Button>
            )}
        </Row>
    )
}

/** Which apps can use Umber: one line for each that is installed, and the setup for the rest. */
export function AgentAppRows({
    bridge,
    url,
}: {
    readonly bridge: McpBridge
    readonly url: string
}) {
    const { apps, changing, toggle } = useAgentApps(bridge)
    const { notify } = useNotifications()

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(setupFor(url))
            notify({
                title: 'Copied. Paste it into any agent and it adds Umber.',
                lifetime: BRIEF_MS,
            })
        } catch {
            notify({ title: 'Umber could not copy the setup', body: 'Try again.' })
        }
    }

    return (
        <>
            {apps.map((app) => (
                <AppRow
                    app={app}
                    disabled={changing !== null}
                    key={app.id}
                    onClick={() => void toggle(app)}
                />
            ))}
            <Row icon={<Plug aria-hidden className="text-soft" size={19} />} title="Another app">
                <Button onClick={() => void copy()}>Copy setup</Button>
            </Row>
        </>
    )
}
