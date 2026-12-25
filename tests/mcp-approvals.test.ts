// @vitest-environment node
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { CreationFiles } from '../apps/desktop/src/main/mcp/files'
import { GenerationJobs } from '../apps/desktop/src/main/mcp/jobs'
import { SpendLedger } from '../apps/desktop/src/main/mcp/spend'
import type { McpSettings } from '../packages/ui/src/features/mcp/contract'
import { fakeRenderer, type FakeRendererOptions } from './mcp-renderer'

/** When Umber asks the person before an agent spends, driven through the jobs that wait for it. */

const MINUTE = 60_000
const directories: string[] = []

beforeEach(() => {
    vi.useFakeTimers({
        now: new Date(2026, 11, 22, 12),
        toFake: ['Date', 'setTimeout', 'clearTimeout'],
    })
})

afterEach(async () => {
    vi.useRealTimers()
    await Promise.all(
        directories
            .splice(0)
            .map((path) => rm(path, { recursive: true, maxRetries: 5, retryDelay: 20 })),
    )
})

async function setup(options: FakeRendererOptions, limits: McpSettings['limits'] = []) {
    const directory = await mkdtemp(join(tmpdir(), 'umber-approvals-test-'))
    directories.push(directory)
    const renderer = fakeRenderer(options)
    const jobs = new GenerationJobs({
        dispatch: renderer.dispatch,
        ledger: await SpendLedger.open(join(directory, 'spend.json')),
        files: new CreationFiles(join(directory, 'files')),
        settings: () => ({ enabled: true, access: 'both', limits }),
        updated: () => {},
    })
    const submit = (agent = 'Claude Code', count = 1) =>
        jobs.submit({
            agent,
            kind: 'image',
            requests: [{ kind: 'image', model: 'nano', prompt: 'A vase', count, references: [] }],
        })
    const answer = (value: 'once' | 'today' | 'no') => {
        const { question } = jobs.approvals
        if (question === null) throw new Error('Nothing was asked')
        jobs.approvals.answer(question, value)
    }
    return { answer, approvals: jobs.approvals, jobs, renderer, submit }
}

test('up to a dollar runs, and what goes past it becomes one question for the whole batch', async () => {
    const { answer, approvals, jobs, renderer, submit } = await setup({
        cost: 0.4,
        blocked: ['image'],
    })
    await submit()
    await submit()
    expect(approvals.question).toBeNull()
    const third = await submit('Claude Code', 4)
    const fourth = await submit('Claude Code', 4)
    expect(third).toMatchObject({ status: 'queued', note: expect.stringContaining('asking') })
    expect(approvals.question).toMatchObject({
        jobs: [third.jobId, fourth.jobId],
        title: 'Claude Code wants to spend $0.80',
        detail: '8 pictures, Model nano',
    })
    answer('once')
    expect(approvals.question).toBeNull()
    renderer.release()
    expect(await jobs.wait(fourth.jobId)).toMatchObject({ status: 'succeeded' })
})

test('an answer covers the jobs it was given for and not one that came later', async () => {
    const { approvals, jobs, submit } = await setup({ cost: 1.1 })
    const first = await submit()
    const seen = approvals.question
    const second = await submit()
    if (seen !== null) approvals.answer(seen, 'once')
    expect(await jobs.wait(first.jobId)).toMatchObject({ status: 'succeeded' })
    expect(approvals.question).toMatchObject({
        jobs: [second.jobId],
        title: 'Claude Code wants to spend $1.10',
    })
})

test('nobody answering for five minutes means no', async () => {
    const { approvals, jobs, renderer, submit } = await setup({ cost: 2 })
    const first = await submit()
    await vi.advanceTimersByTimeAsync(4 * MINUTE)
    // A question that grew has to be read again, so its time starts over.
    const second = await submit()
    await vi.advanceTimersByTimeAsync(4 * MINUTE)
    expect(approvals.question?.jobs).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(MINUTE)
    for (const { jobId } of [first, second])
        // oxlint-disable-next-line eslint/no-await-in-loop
        expect(await jobs.wait(jobId)).toMatchObject({
            status: 'failed',
            error: expect.stringContaining('Nobody answered'),
        })
    expect(approvals.question).toBeNull()
    expect(renderer.generated()).toBe(0)
})

test('after a no even a cheap job asks, until the next yes', async () => {
    const { answer, approvals, jobs, submit } = await setup({ cost: 0.6 })
    // Each on its own is under a dollar. Together they are not.
    const [, over] = await Promise.all([submit(), submit()])
    answer('no')
    expect(await jobs.wait(over.jobId)).toMatchObject({
        status: 'failed',
        error: expect.stringContaining('said no'),
    })
    await submit('Codex')
    expect(approvals.question).toBeNull()
    const cheap = await submit()
    expect(approvals.question?.title).toBe('Claude Code wants to spend $0.60')
    answer('once')
    await jobs.wait(cheap.jobId)
    await submit()
    expect(approvals.question).toBeNull()
})

test('allowed until an amount today, an agent runs on until it gets there or the day ends', async () => {
    const { answer, approvals, jobs, submit } = await setup({ cost: 2 }, [
        { usd: 5, days: 1 },
        { usd: 50, days: 7 },
    ])
    const first = await submit()
    expect(approvals.question?.untilUsd).toBe(5)
    answer('today')
    await jobs.wait(first.jobId)
    // One agent's yes is not another's.
    await submit('Codex')
    expect(approvals.question?.title).toContain('Codex')
    answer('no')
    const second = await submit()
    expect(second).toMatchObject({ status: 'running' })
    await jobs.wait(second.jobId)
    await expect(submit()).rejects.toThrow('Your limit of $5.00 per day')
    vi.setSystemTime(new Date(2026, 11, 23, 12, 1))
    await expect(submit()).resolves.toMatchObject({ status: 'queued' })
})

test('without a daily limit the offer is the next five dollars, and it holds', async () => {
    const { answer, approvals, jobs, submit } = await setup({ cost: 3 })
    const first = await submit()
    expect(approvals.question?.untilUsd).toBe(5)
    answer('today')
    await jobs.wait(first.jobId)
    await expect(submit()).resolves.toMatchObject({ status: 'queued' })
    expect(approvals.question?.untilUsd).toBe(10)
})

test('a price nobody knows always asks', async () => {
    const { approvals, submit } = await setup({ cost: null })
    await submit()
    expect(approvals.question?.title).toBe('Claude Code wants to spend an unknown amount')
})
