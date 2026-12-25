/** Fixed, because it is written in the settings of every agent that uses Umber. */
export const MCP_PORT = 19432

/** The address agents connect to. Only this computer can reach it. */
export const MCP_URL = `http://127.0.0.1:${MCP_PORT}/mcp`

export const MCP_CHANNELS = {
    status: 'umber:mcp:status',
    update: 'umber:mcp:update',
    reset: 'umber:mcp:reset',
    answer: 'umber:mcp:answer',
    apps: 'umber:mcp:apps',
    connect: 'umber:mcp:connect',
    disconnect: 'umber:mcp:disconnect',
    changed: 'umber:mcp:changed',
    ready: 'umber:mcp:ready',
    request: 'umber:mcp:request',
    response: 'umber:mcp:response',
} as const
