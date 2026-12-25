import { Check, Copy } from 'lucide-react'
import { useCallback } from 'react'

import { Button } from '../../components/ui/button'
import { Tooltip } from '../../components/ui/tooltip'
import type { AgentApp } from '../mcp/contract'
import { useAgentApps } from '../mcp/use-agent-apps'
import { useCopyText } from '../mcp/use-copy-text'

/** Which agent apps can use Umber: one row per installed app, and the setup text for the rest. */

/** Enough for an agent to register Umber in whichever app it runs in. */
function connectInstructions(url: string): string {
    return `Add Umber, the image and video app on this computer, as an MCP server named "umber". It is a Streamable HTTP server at ${url} and needs no authentication.

T3 Code: use your t3_mcp_server_update tool, or add the URL in Settings > Tools.
Claude Code: claude mcp add --transport http --scope user umber ${url}
Codex: codex mcp add umber --url ${url}

New sessions get the tools.`
}

function AppRow({
    app: { connected, id, name },
    busy,
    failed,
    onConnect,
}: {
    readonly app: AgentApp
    readonly busy: boolean
    readonly failed: boolean
    readonly onConnect: (id: AgentApp['id']) => void
}) {
    const connect = useCallback(() => onConnect(id), [id, onConnect])

    return (
        <li className="flex h-11 items-center gap-3">
            <span className="flex-1 text-sm font-medium">{name}</span>
            {failed ? <span className="text-[13px] text-rose-600">Could not connect</span> : null}
            {connected ? (
                <Tooltip label="New sessions can use Umber.">
                    <span className="text-[13px] text-muted">Connected</span>
                </Tooltip>
            ) : (
                <Button
                    aria-label={`Connect ${name}`}
                    disabled={busy}
                    onClick={connect}
                    size="sm"
                    variant="glass"
                >
                    Connect
                </Button>
            )}
        </li>
    )
}

function OtherAppsRow({ url }: { readonly url: string }) {
    const { copied, copy, failed, reset } = useCopyText(connectInstructions(url))

    return (
        <li className="flex h-11 items-center gap-3">
            <span className="flex-1 text-sm font-medium">Other apps</span>
            <Tooltip label="Paste it into any agent and it adds Umber by itself.">
                <Button className="-me-3.5" onBlur={reset} onClick={copy} size="sm" variant="ghost">
                    {copied ? <Check aria-hidden className="text-accent" /> : <Copy aria-hidden />}
                    {copied ? 'Copied' : failed ? 'Could not copy' : 'Copy setup'}
                </Button>
            </Tooltip>
        </li>
    )
}

export function McpApps({ url }: { readonly url: string }) {
    const { apps, connect, connecting, failed } = useAgentApps()

    return (
        <ul>
            {apps.map((app) => (
                <AppRow
                    app={app}
                    busy={connecting !== null}
                    failed={failed === app.id}
                    key={app.id}
                    onConnect={connect}
                />
            ))}
            <OtherAppsRow url={url} />
        </ul>
    )
}
