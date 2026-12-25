// @vitest-environment node
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { request as httpRequest } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { afterEach, expect, test, vi } from 'vitest'

import { CreationFiles } from '../apps/desktop/src/main/mcp/files'
import { McpListener } from '../apps/desktop/src/main/mcp/server'
import { SpendLedger } from '../apps/desktop/src/main/mcp/spend'
import type { McpSettings } from '../packages/ui/src/features/mcp/contract'
import { fakeRenderer } from './mcp-renderer'

const cleanups: Array<() => unknown> = []
const PNG = Buffer.from('89504e470d0a1a0a00', 'hex')
const NOW = Date.UTC(2026, 11, 25)
const vase = { model: 'test', prompt: 'A vase' }

afterEach(async () => {
    await Promise.all(cleanups.splice(0).map((cleanup) => cleanup()))
})

async function start(renderer = fakeRenderer(), overrides: Partial<McpSettings> = {}) {
    const directory = await mkdtemp(join(tmpdir(), 'umber-server-test-'))
    const listener = new McpListener({
        port: 0,
        version: '1.2.3',
        dispatch: renderer.dispatch,
        ledger: await SpendLedger.open(join(directory, 'spend.json')),
        files: new CreationFiles(join(directory, 'files')),
        settings: () => ({ enabled: true, access: 'both', limits: [], ...overrides }),
        updated: () => {},
    })
    const port = await listener.start()
    cleanups.push(
        // The ledger may still be writing, so give it a moment.
        () => rm(directory, { recursive: true, maxRetries: 5, retryDelay: 20 }),
        () => listener.stop(),
    )
    return { listener, renderer, directory, url: `http://127.0.0.1:${port}/mcp` }
}

interface AgentOptions {
    /** What it calls itself. */
    readonly app?: string
    readonly mode?: 'auto' | 'legacy'
    readonly userAgent?: string
}

/** Calls tools the way an agent does, and reads back the JSON or the error text. */
async function connect(
    url: string,
    { app = 'test', mode = 'auto', userAgent = 'test/1.0' }: AgentOptions = {},
) {
    const client = new Client({ name: app, version: '1.0.0' }, { versionNegotiation: { mode } })
    const requestInit = { headers: { 'User-Agent': userAgent } }
    await client.connect(new StreamableHTTPClientTransport(new URL(url), { requestInit }))
    cleanups.push(() => client.close())
    return {
        client,
        call: async (name: string, args: Record<string, unknown>) => {
            const { content, isError } = await client.callTool({ name, arguments: args })
            const [block] = content
            const text = block?.type === 'text' ? block.text : ''
            return isError === true ? { error: text } : JSON.parse(text)
        },
    }
}

function statusWith(url: string, headers: Record<string, string>): Promise<number | undefined> {
    return new Promise((resolve, reject) => {
        const request = httpRequest(url, { method: 'POST', headers }, (response) => {
            response.resume()
            resolve(response.statusCode)
        })
        request.on('error', reject)
        request.end('{}')
    })
}

test.each(['auto', 'legacy'] as const)(
    'a %s client generates an image and gets a file it can open',
    async (mode) => {
        const { url } = await start()
        const { call, client } = await connect(url, { mode })
        expect(client.getServerVersion()).toMatchObject({ name: 'umber', version: '1.2.3' })
        expect(client.getInstructions()?.slice(0, 512)).toContain('wait_for_generation')
        expect(await call('list_models', { kind: 'image' })).toMatchObject({
            connected: [{ id: 'image-model' }],
        })
        const { jobId } = await call('generate_image', vase)
        const { outputs, status } = await call('wait_for_generation', { jobId })
        expect(status).toBe('succeeded')
        expect([...(await readFile(outputs[0].path))]).toEqual([1, 2, 3])
        const creation = await call('get_creation', { id: 'saved' })
        expect(creation).toMatchObject({ prompt: 'A vase', path: outputs[0].path })
    },
)

test('saveTo puts the result in the project, and a bad one is refused before it is paid for', async () => {
    const { directory, renderer, url } = await start()
    const home = await realpath(directory)
    vi.stubEnv('HOME', home)
    vi.stubEnv('USERPROFILE', home)
    cleanups.push(() => vi.unstubAllEnvs())
    await mkdir(join(home, 'site'))
    const { call } = await connect(url)
    const refused = await call('generate_image', { ...vase, saveTo: join(home, '.zshrc.png') })
    expect(refused.error).toContain('not a file name')
    expect(renderer.requests).toEqual([])
    const { jobId } = await call('generate_image', {
        ...vase,
        saveTo: join(home, 'site', 'hero.png'),
    })
    expect(await call('wait_for_generation', { jobId })).toMatchObject({
        outputs: [{ path: join(home, 'site', 'hero.png') }],
    })
    // Asked for on an estimate, it would look like something gets saved.
    expect((await call('estimate_image', { ...vase, saveTo: home })).error).toContain('saveTo')
})

test('compare sends one prompt to every model under one id', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
    cleanups.push(() => vi.useRealTimers())
    const { renderer, url } = await start()
    const { call } = await connect(url)
    const { error } = await call('compare', { prompt: 'A vase', models: ['a', 'a'] })
    expect(error).toContain('Name each model once')
    const { estimatedTotalCost, jobId } = await call('compare', {
        prompt: 'A vase',
        models: ['a', 'b'],
        aspectRatio: '1:1',
    })
    expect(estimatedTotalCost).toBe(0.2)
    const { results } = await call('wait_for_generation', { jobId })
    expect(results).toMatchObject([
        { modelId: 'a', status: 'succeeded' },
        { modelId: 'b', status: 'succeeded' },
    ])
    const sent = renderer.requests.flatMap(({ action, input }) =>
        action === 'generate' ? [input] : [],
    )
    const runId = expect.stringMatching(/^[\w-]{36}$/u)
    // The gallery shows the last one first, so every next model is asked a moment earlier.
    expect(sent).toMatchObject([
        { model: 'a', prompt: 'A vase', aspectRatio: '1:1', count: 1, runId, askedAt: NOW },
        { model: 'b', prompt: 'A vase', aspectRatio: '1:1', count: 1, runId, askedAt: NOW - 1 },
    ])
    const [first, second] = sent.map((input) => JSON.stringify(input))
    expect(first).toBe(
        second?.replace('"model":"b"', '"model":"a"').replace(String(NOW - 1), String(NOW)),
    )
})

test.each<[AgentOptions, string]>([
    [{ app: 'claude-code' }, 'Claude Code'],
    [{ mode: 'legacy', userAgent: 'codex-mcp-client/0.179.0' }, 'Codex'],
    [{ app: 'Fancy <b>Bot</b>' }, 'Fancy bBotb'],
])('the question names the agent that asks: %j', async (agent, name) => {
    const { listener, url } = await start(fakeRenderer({ cost: 3.3 }))
    const { call } = await connect(url, agent)
    const { jobId, note, status } = await call('generate_image', vase)
    expect({ note, status }).toEqual({ status: 'queued', note: expect.stringContaining('Umber') })
    const { question } = listener
    expect(question?.title).toBe(`${name} wants to spend $3.30`)
    if (question !== null) listener.answer(question, 'no')
    expect((await call('wait_for_generation', { jobId })).error).toContain('The user said no')
})

test('browser pages, foreign hosts and the old API paths never reach the tools', async () => {
    const { renderer, url } = await start()
    expect(await statusWith(url, { Origin: 'https://example.com' })).toBe(403)
    expect(await statusWith(url, { Host: 'example.com' })).toBe(403)
    const old = await fetch(url.replace('/mcp', '/v1/models'))
    expect(old.status).toBe(404)
    expect(await old.text()).toContain(url)
    expect(renderer.requests).toEqual([])
})

test('a kind that is turned off stays listed and tells the agent who can allow it', async () => {
    const { renderer, url } = await start(fakeRenderer(), { access: 'images' })
    const { call, client } = await connect(url)
    const { tools } = await client.listTools()
    expect(tools.map((tool) => tool.name)).toContain('generate_video')
    const blocked = await Promise.all([
        call('list_models', { kind: 'video' }),
        call('estimate_video', vase),
        call('generate_video', vase),
    ])
    for (const { error } of blocked) expect(error).toContain('Umber Settings')
    expect(renderer.requests).toEqual([])
    await call('get_creation', { id: 'saved' })
    expect(renderer.requests).toEqual([
        { action: 'creation', input: { id: 'saved', kinds: ['image'] } },
    ])
})

test('estimates report what is left of each limit', async () => {
    const { url } = await start(fakeRenderer(), { limits: [{ usd: 1, days: 7 }] })
    const { call } = await connect(url)
    const { jobId } = await call('generate_image', vase)
    await call('wait_for_generation', { jobId })
    expect(await call('estimate_image', vase)).toMatchObject({
        estimatedTotalCost: 0.1,
        limits: [{ usd: 1, days: 7, spent: 0.1, remaining: expect.closeTo(0.9) }],
    })
})

test('video frames and references are read from disk into their own slots', async () => {
    const { directory, renderer, url } = await start()
    const { call } = await connect(url)
    const paths = ['first', 'last', 'style'].map((name) => join(directory, `${name}.jpg`))
    await Promise.all(paths.map((path) => writeFile(path, PNG)))
    const [firstFrame, lastFrame, style] = paths
    await call('estimate_video', { ...vase, firstFrame, lastFrame, references: [style] })
    // The type follows the bytes, not the misleading extension.
    expect(renderer.requests).toMatchObject([
        {
            action: 'estimate',
            input: {
                kind: 'video',
                firstFrame: { name: 'first.jpg', mediaType: 'image/png' },
                lastFrame: { name: 'last.jpg' },
                references: [{ name: 'style.jpg' }],
            },
        },
    ])
})

test('files that are not images, and arguments no tool has, are refused before Umber sees them', async () => {
    const { directory, renderer, url } = await start()
    const { call } = await connect(url)
    const secret = join(directory, 'secret.png')
    const large = join(directory, 'large.png')
    await writeFile(secret, 'PRIVATE KEY')
    await writeFile(large, Buffer.concat([PNG, Buffer.alloc(10 * 1024 * 1024)]))
    const refused = await Promise.all(
        [
            { references: [secret] },
            { references: [large] },
            { references: [directory] },
            { references: [join(directory, 'missing.png')] },
            { references: ['relative.png'] },
            { count: 5 },
            { prompt: '   ' },
            { durationSeconds: 8 },
        ].map((extra) => call('generate_image', { ...vase, ...extra })),
    )
    expect(refused.map(({ error }) => error)).toEqual([
        expect.stringContaining('not a PNG'),
        expect.stringContaining('larger than 10 MiB'),
        expect.stringContaining('not a file'),
        expect.stringContaining('could not open'),
        expect.stringContaining('absolute path'),
        expect.stringContaining('count'),
        expect.stringContaining('Write a prompt'),
        expect.stringContaining('durationSeconds'),
    ])
    expect(renderer.requests).toEqual([])
})

test('stopping cuts off a waiting agent but keeps the job for when MCP is back on', async () => {
    const renderer = fakeRenderer({ blocked: ['image'] })
    const { listener, url } = await start(renderer)
    const { call } = await connect(url)
    const { jobId } = await call('generate_image', vase)
    const waiting = call('wait_for_generation', { jobId })
    const cutOff = expect(waiting).rejects.toThrow()
    await listener.stop()
    await cutOff
    expect(listener.busy).toBe(true)
    renderer.release()
    const port = await listener.start()
    const again = await connect(`http://127.0.0.1:${port}/mcp`)
    expect(await again.call('wait_for_generation', { jobId })).toMatchObject({
        status: 'succeeded',
    })
})
