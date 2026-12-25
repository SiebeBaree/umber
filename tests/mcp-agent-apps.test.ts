// @vitest-environment node
import {
    chmod,
    lstat,
    mkdir,
    mkdtemp,
    readdir,
    readFile,
    rm,
    stat,
    symlink,
    writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'

import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import {
    connectAgentApp,
    disconnectAgentApp,
    listAgentApps,
} from '../apps/desktop/src/main/mcp/agent-apps'
import { MCP_URL } from '../apps/desktop/src/shared/mcp'

/** Connecting apps in a home folder of its own, with stand-ins for their commands. */

let home = ''
const cursor = () => join(home, '.cursor', 'mcp.json')

beforeEach(async () => {
    home = await mkdtemp(join(tmpdir(), 'umber-apps-test-'))
    await mkdir(join(home, 'bin'))
    await mkdir(join(home, '.cursor'))
    vi.stubEnv('HOME', home)
    vi.stubEnv('USERPROFILE', home)
    vi.stubEnv('CLAUDE_CONFIG_DIR', home)
    // First on the PATH, so a test never reaches an app that is really installed.
    vi.stubEnv('PATH', [join(home, 'bin'), process.env['PATH']].join(delimiter))
    await command('claude', 'exit 1')
    await command('codex', 'exit 1')
})

afterEach(async () => {
    vi.unstubAllEnvs()
    await rm(home, { recursive: true })
})

function command(name: string, script: string) {
    return writeFile(join(home, 'bin', name), `#!/bin/sh\n${script}\n`, { mode: 0o755 })
}

async function connected() {
    const apps = await listAgentApps()
    return apps.filter((app) => app.connected).map((app) => app.id)
}

test('Claude Code and Codex are added by their own command, for every project', async () => {
    await command(
        'claude',
        `echo "$@" > "$HOME/ran"; echo '{"mcpServers":{"umber":{"type":"http","url":"${MCP_URL}"}}}' > "$HOME/.claude.json"`,
    )
    await command(
        'codex',
        `[ "$2" = add ] && echo "$@" > "$HOME/added"; [ -f "$HOME/added" ] && echo '{"transport":{"url":"${MCP_URL}"}}'`,
    )
    expect(await connected()).toEqual([])
    await connectAgentApp('claude-code')
    expect(await readFile(join(home, 'ran'), 'utf8')).toBe(
        `mcp add --transport http --scope user umber ${MCP_URL}\n`,
    )
    await connectAgentApp('codex')
    expect(await readFile(join(home, 'added'), 'utf8')).toBe(`mcp add umber --url ${MCP_URL}\n`)
    expect(await connected()).toEqual(['claude-code', 'codex'])
})

test('a command that fails is reported, and so is an app Umber does not know', async () => {
    await expect(connectAgentApp('codex')).rejects.toThrow()
    await expect(connectAgentApp('../codex')).rejects.toThrow('Unknown agent app')
})

test('Cursor keeps everything else in its settings, with the old file as a backup', async () => {
    const before = `{\n\t"theme": "dark",\n\t"mcpServers": {\n\t\t"other": { "command": "x", "env": { "KEY": "1" } }\n\t}\n}`
    await writeFile(cursor(), before, { mode: 0o600 })
    await connectAgentApp('cursor')
    const after = await readFile(cursor(), 'utf8')
    expect(JSON.parse(after)).toEqual({
        theme: 'dark',
        mcpServers: { other: { command: 'x', env: { KEY: '1' } }, umber: { url: MCP_URL } },
    })
    expect(after).toContain('\n\t"theme"')
    expect((await stat(cursor())).mode & 0o777).toBe(0o600)
    expect(await readFile(`${cursor()}.umber-backup`, 'utf8')).toBe(before)
    expect(await readdir(join(home, '.cursor'))).toHaveLength(2)
    expect(await connected()).toEqual(['cursor'])
})

test('disconnecting only takes Umber out', async () => {
    await command('claude', `echo "$@" > "$HOME/claude"`)
    await command('codex', `[ "$2" = remove ] && echo "$@" > "$HOME/codex"`)
    await writeFile(cursor(), '{"theme":"dark","mcpServers":{"other":{"command":"x"}}}')
    await connectAgentApp('cursor')
    await disconnectAgentApp('cursor')
    expect(JSON.parse(await readFile(cursor(), 'utf8'))).toEqual({
        theme: 'dark',
        mcpServers: { other: { command: 'x' } },
    })
    await disconnectAgentApp('claude-code')
    expect(await readFile(join(home, 'claude'), 'utf8')).toBe('mcp remove --scope user umber\n')
    await disconnectAgentApp('codex')
    expect(await readFile(join(home, 'codex'), 'utf8')).toBe('mcp remove umber\n')
})

test('Cursor settings that are a link stay one', async () => {
    const real = join(home, 'dotfiles.json')
    await writeFile(real, '{}')
    await symlink(real, cursor())
    await connectAgentApp('cursor')
    expect((await lstat(cursor())).isSymbolicLink()).toBe(true)
    expect(await readFile(real, 'utf8')).toContain(MCP_URL)
})

test('a link to settings that are not there is left as it is', async () => {
    await symlink(join(home, 'nowhere.json'), cursor())
    await expect(connectAgentApp('cursor')).rejects.toThrow('ENOENT')
    expect((await lstat(cursor())).isSymbolicLink()).toBe(true)
    expect(await readdir(join(home, '.cursor'))).toEqual(['mcp.json'])
})

test('settings that are write protected are left as they are', async () => {
    await writeFile(cursor(), '{}')
    await chmod(cursor(), 0o444)
    await expect(connectAgentApp('cursor')).rejects.toThrow('EACCES')
    expect(await readFile(cursor(), 'utf8')).toBe('{}')
    expect(await readdir(join(home, '.cursor'))).toEqual(['mcp.json'])
})

test('a server of their own with the same name is still in the backup after a disconnect', async () => {
    const own = '{"mcpServers":{"umber":{"command":"my-own"}}}'
    await writeFile(cursor(), own)
    await connectAgentApp('cursor')
    await disconnectAgentApp('cursor')
    expect(await readFile(`${cursor()}.umber-backup`, 'utf8')).toBe(own)
})

test.each(['{ "mcpServers": { // mine\n } }', '[]', '{"mcpServers":[]}'])(
    'Cursor settings Umber cannot read are left as they are: %s',
    async (text) => {
        await writeFile(cursor(), text)
        await expect(connectAgentApp('cursor')).rejects.toThrow()
        expect(await readFile(cursor(), 'utf8')).toBe(text)
        expect(await readdir(join(home, '.cursor'))).toEqual(['mcp.json'])
    },
)

test('Cursor is only listed when it is there, and an old address is not connected', async () => {
    await writeFile(cursor(), '{"mcpServers":{"umber":{"url":"http://127.0.0.1:1/mcp"}}}')
    expect(await listAgentApps()).toContainEqual({ id: 'cursor', name: 'Cursor', connected: false })
    await rm(join(home, '.cursor'), { recursive: true })
    expect((await listAgentApps()).map(({ id }) => id)).toEqual(['claude-code', 'codex'])
})
