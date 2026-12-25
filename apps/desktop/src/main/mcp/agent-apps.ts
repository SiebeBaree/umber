import { exec, execFile } from 'node:child_process'
import {
    access,
    constants,
    copyFile,
    lstat,
    mkdir,
    readdir,
    readFile,
    realpath,
    rename,
    stat,
    writeFile,
} from 'node:fs/promises'
import { homedir } from 'node:os'
import { delimiter, dirname, isAbsolute, join } from 'node:path'
import { promisify } from 'node:util'

import type { AgentApp } from '@umber/ui/mcp'

import { MCP_URL } from '../../shared/mcp'

/**
 * The agent apps on this computer, and adding Umber to them or taking it out.
 *
 * Claude Code and Codex have a command for this, so that is what runs, exactly
 * as the setup text for other apps gives it. Cursor only has its settings file.
 * Nothing changes until the person asks for it.
 */

const NAME = 'umber'
/** Longer than either command needs, so a stuck one does not leave the button waiting. */
const PATIENCE = 20_000

const run = promisify(execFile)
const runInShell = promisify(exec)

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The address a settings file has for Umber, in the shape Claude Code and Cursor share. */
function addressIn(settings: unknown): unknown {
    if (!isRecord(settings) || !isRecord(settings['mcpServers'])) return undefined
    const entry = settings['mcpServers'][NAME]
    return isRecord(entry) ? entry['url'] : undefined
}

async function readJson(path: string): Promise<unknown> {
    return JSON.parse(await readFile(path, 'utf8'))
}

/**
 * Where a command can be. An app opened from the Dock does not get the PATH of
 * the person's terminal, so the places installers use are looked at too.
 */
async function commandFolders(): Promise<readonly string[]> {
    const home = homedir()
    const nvm = join(home, '.nvm', 'versions', 'node')
    const versions = await readdir(nvm).catch(() => [])
    return [
        ...(process.env['PATH'] ?? '').split(delimiter).filter((folder) => isAbsolute(folder)),
        join(home, '.local', 'bin'),
        join(home, '.claude', 'local'),
        join(home, '.bun', 'bin'),
        join(home, '.volta', 'bin'),
        join(home, '.npm-global', 'bin'),
        ...(process.platform === 'win32'
            ? [join(home, 'AppData', 'Roaming', 'npm')]
            : ['/opt/homebrew/bin', '/usr/local/bin']),
        ...versions.toReversed().map((version) => join(nvm, version, 'bin')),
    ]
}

async function findCommand(name: string): Promise<string | undefined> {
    const names = process.platform === 'win32' ? [`${name}.exe`, `${name}.cmd`] : [name]
    const folders = await commandFolders()
    const paths = folders.flatMap((folder) => names.map((file) => join(folder, file)))
    const found = await Promise.all(
        paths.map((path) =>
            access(path, constants.X_OK).then(
                () => true,
                () => false,
            ),
        ),
    )
    return paths.find((_, index) => found[index])
}

/** Runs an agent's own command. `args` are always ours, never something typed or received. */
async function runCommand(name: string, args: readonly string[]): Promise<string> {
    const path = await findCommand(name)
    if (path === undefined) throw new Error(`${name} is not installed`)
    // Installed with npm, the command is a script that needs the node next to it.
    const folders = [dirname(path), ...(await commandFolders())]
    const options = {
        timeout: PATIENCE,
        env: { ...process.env, PATH: folders.join(delimiter) },
    }
    // Windows only runs a .cmd file through its shell.
    const { stdout } = path.endsWith('.cmd')
        ? await runInShell(`"${path}" ${args.join(' ')}`, options)
        : await run(path, args, options)
    return stdout
}

async function claudeAddress(): Promise<unknown> {
    const folder = process.env['CLAUDE_CONFIG_DIR'] ?? homedir()
    return addressIn(await readJson(join(folder, '.claude.json')))
}

async function codexAddress(): Promise<unknown> {
    const server: unknown = JSON.parse(await runCommand('codex', ['mcp', 'get', NAME, '--json']))
    return isRecord(server) && isRecord(server['transport'])
        ? server['transport']['url']
        : undefined
}

const cursorFolder = () => join(homedir(), '.cursor')
const cursorSettings = () => join(cursorFolder(), 'mcp.json')

type Servers = Readonly<Record<string, unknown>>

function isThere(path: string): Promise<boolean> {
    return lstat(path).then(
        () => true,
        () => false,
    )
}

/**
 * The file to replace, or null when there is none yet. Dotfiles are often links,
 * and replacing the file behind one keeps the link. Rejects for a link to nothing
 * and for a file that is write protected, which a replacement would get around.
 */
async function cursorFile() {
    if (!(await isThere(cursorSettings()))) return null
    const path = await realpath(cursorSettings())
    await access(path, constants.W_OK)
    const { mode } = await stat(path)
    return { path, mode: mode & 0o777, text: await readFile(path, 'utf8') }
}

/**
 * Changes the servers in Cursor's settings and leaves everything else as it was.
 * The first file it ever replaced stays next to it as a backup, and the new one
 * only takes its place once it is complete.
 */
async function changeCursor(change: (servers: Servers) => Servers): Promise<void> {
    await mkdir(cursorFolder(), { recursive: true })
    const before = await cursorFile()
    const { mode, path, text } = before ?? { path: cursorSettings(), mode: 0o600, text: '{}' }
    const settings: unknown = JSON.parse(text)
    // Written by hand in a way this does not understand, so it is left alone.
    if (!isRecord(settings)) throw new Error('Cursor settings are not an object')
    const servers = settings['mcpServers'] ?? {}
    if (!isRecord(servers)) throw new Error('Cursor servers are not an object')
    const backup = `${path}.umber-backup`
    if (before !== null && !(await isThere(backup))) await copyFile(path, backup)
    const next = { ...settings, mcpServers: change(servers) }
    const indent = /^[\t ]+/mu.exec(text)?.[0] ?? '  '
    const temporary = `${path}.umber-tmp`
    await writeFile(temporary, `${JSON.stringify(next, null, indent)}\n`, { mode })
    await rename(temporary, path)
}

interface Connector extends Pick<AgentApp, 'id' | 'name'> {
    readonly installed: () => Promise<boolean>
    /** The address it has for Umber now. Rejects or resolves with undefined when it has none. */
    readonly address: () => Promise<unknown>
    readonly connect: () => Promise<unknown>
    readonly disconnect: () => Promise<unknown>
}

const CONNECTORS: readonly Connector[] = [
    {
        id: 'claude-code',
        name: 'Claude Code',
        installed: async () => (await findCommand('claude')) !== undefined,
        address: claudeAddress,
        connect: () =>
            runCommand('claude', [
                'mcp',
                'add',
                '--transport',
                'http',
                '--scope',
                'user',
                NAME,
                MCP_URL,
            ]),
        disconnect: () => runCommand('claude', ['mcp', 'remove', '--scope', 'user', NAME]),
    },
    {
        id: 'codex',
        name: 'Codex',
        installed: async () => (await findCommand('codex')) !== undefined,
        address: codexAddress,
        connect: () => runCommand('codex', ['mcp', 'add', NAME, '--url', MCP_URL]),
        disconnect: () => runCommand('codex', ['mcp', 'remove', NAME]),
    },
    {
        id: 'cursor',
        name: 'Cursor',
        installed: () =>
            stat(cursorFolder()).then(
                (stats) => stats.isDirectory(),
                () => false,
            ),
        address: async () => addressIn(await readJson(cursorSettings())),
        connect: () => changeCursor((servers) => ({ ...servers, [NAME]: { url: MCP_URL } })),
        disconnect: () => changeCursor(({ [NAME]: _, ...others }) => others),
    },
]

/** The installed apps, each with whether it already has Umber at its own address. */
export async function listAgentApps(): Promise<readonly AgentApp[]> {
    const apps = await Promise.all(
        CONNECTORS.map(async ({ address, id, installed, name }) =>
            (await installed())
                ? [{ id, name, connected: (await address().catch(() => null)) === MCP_URL }]
                : [],
        ),
    )
    return apps.flat()
}

function connectorOf(app: unknown): Connector {
    const connector = CONNECTORS.find(({ id }) => id === app)
    if (connector === undefined) throw new Error('Unknown agent app')
    return connector
}

/** Adds Umber to one app. Resolves with the list as it is afterwards. */
export async function connectAgentApp(app: unknown): Promise<readonly AgentApp[]> {
    await connectorOf(app).connect()
    return await listAgentApps()
}

/** Takes Umber out of one app. Resolves with the list as it is afterwards. */
export async function disconnectAgentApp(app: unknown): Promise<readonly AgentApp[]> {
    await connectorOf(app).disconnect()
    return await listAgentApps()
}
