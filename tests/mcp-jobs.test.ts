// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, expect, test, vi } from 'vitest'

import { CreationFiles } from '../apps/desktop/src/main/mcp/files'
import { GenerationJobs } from '../apps/desktop/src/main/mcp/jobs'
import { SpendLedger } from '../apps/desktop/src/main/mcp/spend'
import type {
    GenerationRequest,
    McpSettings,
    MediaKind,
} from '../packages/ui/src/features/mcp/contract'
import { fakeRenderer, type FakeRenderer } from './mcp-renderer'

const cleanups: Array<() => unknown> = []

afterEach(async () => {
    await Promise.all(cleanups.splice(0).map((cleanup) => cleanup()))
})

async function setup(renderer: FakeRenderer, limits: McpSettings['limits'] = []) {
    const directory = await mkdtemp(join(tmpdir(), 'umber-jobs-test-'))
    cleanups.push(
        // The ledger may still be writing, so give it a moment.
        () => rm(directory, { recursive: true, maxRetries: 5, retryDelay: 20 }),
    )
    const ledger = await SpendLedger.open(join(directory, 'spend.json'))
    const settings = { enabled: true, access: 'both' as const, limits }
    const jobs = new GenerationJobs({
        dispatch: renderer.dispatch,
        ledger,
        files: new CreationFiles(join(directory, 'files')),
        settings: () => settings,
        updated: () => {},
    })
    return { directory, jobs, ledger, settings }
}

const request = (kind: MediaKind, model = 'test'): GenerationRequest =>
    kind === 'image'
        ? { kind, model, prompt: 'A vase', count: 1, references: [] }
        : { kind, model, prompt: 'A vase', references: [] }

const one = (kind: MediaKind) => ({ agent: 'Claude Code', kind, requests: [request(kind)] })

/** Four of a kind: three to run, and one that has to wait its turn. */
const four = (jobs: GenerationJobs) =>
    Promise.all(Array.from({ length: 4 }, () => jobs.submit(one('image'))))

test('a job runs until its files are on disk and can be read again after it settled', async () => {
    const renderer = fakeRenderer({ blocked: ['image'] })
    const { jobs, ledger } = await setup(renderer)
    const { jobId } = await jobs.submit(one('image'))
    expect(await jobs.wait(jobId, 5)).toEqual({ jobId, kind: 'image', status: 'running' })
    renderer.release()
    const settled = await jobs.wait(jobId)
    expect(settled).toMatchObject({
        status: 'succeeded',
        estimatedTotalCost: 0.1,
        outputs: [{ id: 'saved', mediaType: 'image/png', sizeBytes: 3 }],
    })
    const [output] = (settled as unknown as { outputs: readonly { path: string }[] }).outputs
    expect([...(await readFile(output?.path ?? ''))]).toEqual([1, 2, 3])
    expect(await jobs.wait(jobId)).toEqual(settled)
    expect(ledger.spent(null)).toBe(0.1)
})

test('jobs beyond the first three of a kind wait their turn, and other kinds do not', async () => {
    const renderer = fakeRenderer({ blocked: ['image', 'video'] })
    const { jobs } = await setup(renderer)
    const images = await four(jobs)
    expect(images.map(({ status }) => status)).toEqual(['running', 'running', 'running', 'queued'])
    await expect(jobs.submit(one('video'))).resolves.toMatchObject({ status: 'running' })
    const last = images.at(-1)?.jobId ?? ''
    expect(await jobs.wait(last, 5)).toEqual({ jobId: last, kind: 'image', status: 'queued' })
    renderer.release()
    expect(await jobs.wait(last)).toMatchObject({ status: 'succeeded' })
    expect(renderer.generated()).toBe(5)
})

test.each([
    { change: { enabled: false }, reason: 'turned agents off' },
    { change: { limits: [{ usd: 0.3, days: 1 as const }] }, reason: 'Your limit of $0.30' },
])('a queued job is refused when its turn comes after $change', async ({ change, reason }) => {
    const renderer = fakeRenderer({ blocked: ['image'] })
    const { jobs, ledger, settings } = await setup(renderer, [{ usd: 5, days: 1 }])
    const last = (await four(jobs)).at(-1)?.jobId ?? ''
    Object.assign(settings, change)
    renderer.release()
    expect(await jobs.wait(last)).toMatchObject({
        status: 'failed',
        error: expect.stringContaining(reason),
    })
    await vi.waitFor(() => expect(renderer.generated()).toBe(3))
    expect(ledger.today()).toBeCloseTo(0.3)
})

test('only what may have been charged counts as spent', async () => {
    const outcome = async (failure: 'refused' | 'late' | 'lost') => {
        const { jobs, ledger } = await setup(fakeRenderer({ failure }))
        const { jobId } = await jobs.submit(one('image'))
        const { status } = await jobs.wait(jobId)
        return { status, spent: ledger.spent(null) }
    }
    expect(await outcome('refused')).toEqual({ status: 'failed', spent: 0 })
    expect(await outcome('late')).toEqual({ status: 'failed', spent: 0.1 })
    expect(await outcome('lost')).toEqual({ status: 'failed', spent: 0.1 })
})

test('a job that is running already counts when Umber stops, and one that waits does not', async () => {
    const renderer = fakeRenderer({ blocked: ['image'], failure: 'refused' })
    const { directory, jobs, ledger } = await setup(renderer, [{ usd: 5, days: 1 }])
    const last = (await four(jobs)).at(-1)?.jobId ?? ''
    await vi.waitFor(() => expect(renderer.generated()).toBe(3))
    // What the next start finds after a quit or a crash right now.
    const restarted = await SpendLedger.open(join(directory, 'spend.json'))
    expect(restarted.spent(1)).toBeCloseTo(0.3)
    // Settings says the same, and the job in the queue only takes from what is left.
    expect(ledger.remaining([{ usd: 5, days: 1 }])[0]?.spent).toBeCloseTo(0.3)
    expect(ledger.remaining([{ usd: 5, days: 1 }])[0]?.remaining).toBeCloseTo(4.6)

    // A refusal gives it back.
    renderer.release()
    await jobs.wait(last)
    expect(ledger.spent(1)).toBe(0)
    await vi.waitFor(async () => {
        expect((await SpendLedger.open(join(directory, 'spend.json'))).spent(null)).toBe(0)
    })
})

test('a comparison is one job with one price, and survives a model that fails', async () => {
    const renderer = fakeRenderer({ failure: 'refused', failing: 'b' })
    const { jobs, ledger } = await setup(renderer)
    const { estimatedTotalCost, jobId } = await jobs.submit({
        agent: 'Codex',
        kind: 'image',
        requests: [request('image', 'a'), request('image', 'b'), request('image', 'c')],
    })
    expect(estimatedTotalCost).toBeCloseTo(0.3)
    expect(await jobs.wait(jobId)).toMatchObject({
        status: 'succeeded',
        results: [
            { modelId: 'a', status: 'succeeded', outputs: [{ id: 'saved' }] },
            { modelId: 'b', status: 'failed', error: 'The provider said no.' },
            { modelId: 'c', status: 'succeeded' },
        ],
    })
    expect(ledger.spent(null)).toBeCloseTo(0.2)
})

test('two submissions at once cannot both fit under one limit', async () => {
    const renderer = fakeRenderer({ blocked: ['image', 'video'], cost: 0.6 })
    const { jobs } = await setup(renderer, [{ usd: 1, days: 7 }])
    const results = await Promise.allSettled([jobs.submit(one('image')), jobs.submit(one('video'))])
    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'rejected'])
    await vi.waitFor(() => expect(renderer.generated()).toBe(1))
})

test('what cannot be paid or priced is refused before anything runs', async () => {
    const unpriced = fakeRenderer({ cost: null })
    const limited = await setup(unpriced, [{ usd: 5, days: null }])
    await expect(limited.jobs.submit(one('image'))).rejects.toThrow('no cost estimate')
    const keyless = fakeRenderer({ connected: false })
    const { jobs } = await setup(keyless)
    await expect(jobs.submit(one('image'))).rejects.toThrow('No key in Umber sells Model test')
    expect(unpriced.generated() + keyless.generated()).toBe(0)
})

test('a burst of settling jobs never evicts a running one', async () => {
    const { jobs } = await setup(fakeRenderer({ blocked: ['image'] }))
    const image = await jobs.submit(one('image'))
    for (let index = 0; index < 101; index += 1) {
        // Each video must settle before the next one is admitted.
        // oxlint-disable-next-line eslint/no-await-in-loop
        const video = await jobs.submit(one('video'))
        // oxlint-disable-next-line eslint/no-await-in-loop
        await jobs.wait(video.jobId)
    }
    expect(await jobs.wait(image.jobId, 0)).toMatchObject({ status: 'running' })
})

test('a request still being priced does not start once the user turns MCP off', async () => {
    const renderer = fakeRenderer()
    const { jobs, settings } = await setup(renderer)
    const submitted = jobs.submit(one('image'))
    settings.enabled = false
    await expect(submitted).rejects.toThrow('turned agents off')
    expect(renderer.generated()).toBe(0)
})

test('a file the disk refuses is still reported, with where the user can find it', async () => {
    const { directory, jobs } = await setup(fakeRenderer())
    // A file where the folder should be makes every write fail.
    await writeFile(join(directory, 'files'), '')
    const { jobId } = await jobs.submit(one('image'))
    expect(await jobs.wait(jobId)).toMatchObject({
        status: 'succeeded',
        outputs: [{ id: 'saved', path: null, note: expect.stringContaining('before quitting') }],
    })
})
