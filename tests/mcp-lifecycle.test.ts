// @vitest-environment node
import { mkdtemp, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, expect, test, vi } from 'vitest'

import { McpController } from '../apps/desktop/src/main/mcp/controller'
import { CreationFiles } from '../apps/desktop/src/main/mcp/files'
import { DEFAULT_SETTINGS, readSettings, writeJson } from '../apps/desktop/src/main/mcp/preferences'
import { SpendLedger } from '../apps/desktop/src/main/mcp/spend'
import { fakeRenderer } from './mcp-renderer'

const listener = vi.hoisted(() => ({
    busy: false,
    start: vi.fn(() => Promise.resolve(19432)),
    stop: vi.fn(() => Promise.resolve()),
    clear: vi.fn(),
    answer: vi.fn(),
}))
vi.mock('../apps/desktop/src/main/mcp/server', () => ({
    McpListener: class {
        start = listener.start
        stop = listener.stop
        clear = listener.clear
        answer = listener.answer
        question = null
        get busy() {
            return listener.busy
        }
    },
}))
const directories: string[] = []

afterEach(async () => {
    listener.busy = false
    vi.clearAllMocks()
    await Promise.all(directories.splice(0).map((created) => rm(created, { recursive: true })))
})

async function directory() {
    const created = await mkdtemp(join(tmpdir(), 'umber-mcp-test-'))
    directories.push(created)
    return created
}

async function controller() {
    const root = await directory()
    const path = join(root, 'mcp.json')
    const changed = vi.fn()
    const ledger = await SpendLedger.open(join(root, 'spend.json'))
    const mcp = new McpController(path, await readSettings(path), {
        version: '1.2.3',
        ledger,
        files: new CreationFiles(join(root, 'files')),
        dispatch: fakeRenderer().dispatch,
        changed,
    })
    return { path, mcp, changed, ledger }
}

test('disabled startup opens no listener; toggles persist and reset turns MCP off', async () => {
    const { path, mcp } = await controller()
    await mcp.ready()
    expect(listener.start).not.toHaveBeenCalled()
    await mcp.update({ enabled: true })
    expect(await readSettings(path)).toEqual({
        enabled: true,
        access: 'images',
        limits: [{ usd: 5, days: 1 }],
    })
    expect((await stat(path)).mode & 0o777).toBe(0o600)
    expect(mcp.status().listening).toBe(true)
    await mcp.update({ enabled: false })
    expect(await readSettings(path)).toMatchObject({ enabled: false })
    await mcp.reset()
    expect(mcp.status()).toMatchObject({ enabled: false, listening: false })
    expect(listener.clear).toHaveBeenCalledOnce()
})

test('reset stops admission before checking active generation and preserves access when reset is blocked', async () => {
    const { path, mcp } = await controller()
    await mcp.update({ enabled: true })
    const previous = await readSettings(path)
    // A request was accepted just before the listener finished closing.
    listener.stop.mockImplementationOnce(() => {
        listener.busy = true
        return Promise.resolve()
    })
    await expect(mcp.reset()).rejects.toThrow('Wait for the running agent generation')
    expect(await readSettings(path)).toEqual(previous)
    expect(listener.clear).not.toHaveBeenCalled()
    expect(mcp.status().listening).toBe(true)
})

test('port conflicts are visible and a later toggle can recover', async () => {
    const { mcp, changed } = await controller()
    listener.start.mockRejectedValueOnce(new Error('EADDRINUSE'))
    await mcp.update({ enabled: true })
    expect(changed).toHaveBeenLastCalledWith(
        expect.objectContaining({
            enabled: true,
            listening: false,
            error: expect.stringContaining('port 19432'),
        }),
    )
    await mcp.update({ enabled: false })
    await mcp.update({ enabled: true })
    expect(mcp.status()).toMatchObject({ enabled: true, listening: true, error: null })
})

test('settings from before access and limits read with images only and no limits', async () => {
    const path = join(await directory(), 'mcp.json')
    await writeJson(path, { enabled: true })
    expect(await readSettings(path)).toEqual({ enabled: true, access: 'images', limits: [] })
})

test('updates validate every field, keep one limit per period and reset clears spend', async () => {
    const { path, mcp, ledger } = await controller()
    await expect(mcp.update({ access: 'everything' })).rejects.toThrow('Access')
    await expect(mcp.update({ limits: [{ usd: -1, days: 7 }] })).rejects.toThrow('positive')
    await expect(mcp.update({ limits: [{ usd: 1, days: 3 }] })).rejects.toThrow('period')
    expect(await readSettings(path)).toEqual(DEFAULT_SETTINGS)
    await mcp.update({
        access: 'both',
        limits: [
            { usd: 10, days: null },
            { usd: 3, days: 7 },
            { usd: 2, days: 7 },
        ],
    })
    expect((await readSettings(path)).limits).toEqual([
        { usd: 2, days: 7 },
        { usd: 10, days: null },
    ])
    await ledger.settle(ledger.reserve([], 1.5), 1.5)
    expect(mcp.status().limits).toEqual([
        { usd: 2, days: 7, spent: 1.5 },
        { usd: 10, days: null, spent: 1.5 },
    ])
    await mcp.reset()
    expect(mcp.status()).toMatchObject({
        access: 'images',
        limits: [{ usd: 5, days: 1, spent: 0 }],
    })
    expect(ledger.spent(null)).toBe(0)
})

test('an answer that the dialog cannot have sent never reaches the jobs', async () => {
    const { mcp } = await controller()
    const question = { jobs: ['a'], untilUsd: 5 }
    expect(() => mcp.answer(question, 'forever')).toThrow('Malformed')
    expect(() => mcp.answer({ jobs: ['a'], untilUsd: '5' }, 'today')).toThrow('Malformed')
    expect(listener.answer).not.toHaveBeenCalled()
    mcp.answer(question, 'today')
    expect(listener.answer).toHaveBeenCalledWith(question, 'today')
})

test('the ledger rolls windows, survives a restart and refuses what a limit cannot cover', async () => {
    const path = join(await directory(), 'spend.json')
    const ledger = await SpendLedger.open(path)
    const day = 86_400_000
    const now = Date.now()
    await ledger.settle(ledger.reserve([], 4), 4, now - 10 * day)
    await ledger.settle(ledger.reserve([], 1), 1, now - day / 2)
    expect(ledger.spent(1)).toBe(1)
    expect(ledger.spent(7)).toBe(1)
    expect(ledger.spent(30)).toBe(5)
    expect(ledger.spent(null)).toBe(5)
    expect((await SpendLedger.open(path)).spent(null)).toBe(5)

    const limits = [{ usd: 2, days: 7 as const }]
    const hold = ledger.reserve(limits, 0.6)
    // The first request's hold counts against the second until it settles.
    expect(() => ledger.reserve(limits, 0.6)).toThrow('$0.40 left')
    ledger.release(hold)
    expect(() => ledger.reserve(limits, 0.6)).not.toThrow()
    expect(() => ledger.reserve(limits, null)).toThrow('no cost estimate')
    expect(() => ledger.reserve([], null)).not.toThrow()
})
