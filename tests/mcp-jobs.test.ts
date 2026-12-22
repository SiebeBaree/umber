// @vitest-environment node
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, expect, test } from 'vitest'

import { CreationFiles } from '../apps/desktop/src/main/mcp/files'
import { GenerationJobs } from '../apps/desktop/src/main/mcp/jobs'
import { SpendLedger } from '../apps/desktop/src/main/mcp/spend'
import type {
    GenerationRequest,
    MediaKind,
    SpendingLimit,
} from '../packages/ui/src/features/mcp/contract'
import { fakeRenderer, type FakeRenderer } from './mcp-renderer'

const cleanups: Array<() => unknown> = []

afterEach(async () => {
    await Promise.all(cleanups.splice(0).map((cleanup) => cleanup()))
})

async function setup(renderer: FakeRenderer, limits: readonly SpendingLimit[] = []) {
    const directory = await mkdtemp(join(tmpdir(), 'umber-jobs-test-'))
    const files = new CreationFiles()
    cleanups.push(
        // The ledger may still be writing, so give it a moment.
        () => rm(directory, { recursive: true, maxRetries: 5, retryDelay: 20 }),
        () => files.clear(),
    )
    const ledger = await SpendLedger.open(join(directory, 'spend.json'))
    const jobs = new GenerationJobs({
        dispatch: renderer.dispatch,
        ledger,
        files,
        limits: () => limits,
        settled: () => {},
    })
    return { jobs, ledger }
}

const request = (kind: MediaKind, prompt = 'A vase'): GenerationRequest =>
    kind === 'image'
        ? { kind, model: 'test', prompt, count: 1, references: [] }
        : { kind, model: 'test', prompt, references: [] }

test('a job runs until its files are on disk and can be read again after it settled', async () => {
    const renderer = fakeRenderer({ blocked: ['image'] })
    const { jobs, ledger } = await setup(renderer)
    const { jobId } = await jobs.submit(request('image'))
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

test('an image and a video run side by side, and a second of a kind is told which job to wait for', async () => {
    const { jobs } = await setup(fakeRenderer({ blocked: ['image', 'video'] }))
    const image = await jobs.submit(request('image'))
    await expect(jobs.submit(request('video'))).resolves.toMatchObject({ status: 'running' })
    await expect(jobs.submit(request('image', 'Another'))).rejects.toThrow(image.jobId)
})

test('a refusal counts no spend, while a renderer that vanished counts the estimate', async () => {
    const refused = await setup(fakeRenderer({ failure: 'refused' }))
    const first = await refused.jobs.submit(request('image'))
    expect(await refused.jobs.wait(first.jobId)).toMatchObject({
        status: 'failed',
        error: 'The provider said no.',
    })
    expect(refused.ledger.spent(null)).toBe(0)

    const lost = await setup(fakeRenderer({ failure: 'lost' }))
    const second = await lost.jobs.submit(request('image'))
    expect(await lost.jobs.wait(second.jobId)).toMatchObject({
        status: 'failed',
        error: expect.stringContaining('stopped responding'),
    })
    expect(lost.ledger.spent(null)).toBe(0.1)
})

test('two submissions at once cannot both fit under one limit', async () => {
    const renderer = fakeRenderer({ blocked: ['image', 'video'], cost: 0.6 })
    const { jobs } = await setup(renderer, [{ usd: 1, days: 7 }])
    const results = await Promise.allSettled([
        jobs.submit(request('image')),
        jobs.submit(request('video')),
    ])
    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'rejected'])
    expect(renderer.generated()).toBe(1)
})

test('an unpriced request cannot run while any limit is set', async () => {
    const renderer = fakeRenderer({ cost: null })
    const { jobs } = await setup(renderer, [{ usd: 5, days: null }])
    await expect(jobs.submit(request('image'))).rejects.toThrow('no cost estimate')
    expect(renderer.generated()).toBe(0)
})

test('a burst of settling video jobs never evicts a running image job', async () => {
    const { jobs } = await setup(fakeRenderer({ blocked: ['image'] }))
    const image = await jobs.submit(request('image'))
    for (let index = 0; index < 32; index += 1) {
        // Each video must settle before the next one is admitted.
        // oxlint-disable-next-line eslint/no-await-in-loop
        const video = await jobs.submit(request('video', `video ${index}`))
        // oxlint-disable-next-line eslint/no-await-in-loop
        await jobs.wait(video.jobId)
    }
    expect(await jobs.wait(image.jobId, 0)).toMatchObject({ status: 'running' })
})
