import { beforeEach, expect, test, vi } from 'vitest'

import { bestOffer, defaultModel } from '../packages/ui/src/features/create/catalog'
import { clearCreations, listUsage } from '../packages/ui/src/features/gallery/creations-db'
import { runGeneration } from '../packages/ui/src/features/generate/engine'
import {
    AccessError,
    GenerationError,
    LostTouchError,
} from '../packages/ui/src/features/generate/errors'
import { newJob } from '../packages/ui/src/features/generate/job'
import {
    listPendingRuns,
    removePendingRun,
} from '../packages/ui/src/features/generate/pending-runs'
import type { EngineRequest } from '../packages/ui/src/features/generate/request'
import { launchRun, type RunInput } from '../packages/ui/src/features/generate/run'

/** What stays behind of a run that made nothing. */

vi.mock('../packages/ui/src/features/generate/engine', () => ({ runGeneration: vi.fn() }))

function newRun(kind: 'image' | 'video'): RunInput {
    const model = defaultModel(kind)
    const input = {
        ...bestOffer(model, new Set()),
        prompt: 'A lighthouse',
        settings: {
            modelId: model.id,
            aspectRatio: model.aspectRatios[0],
            resolution: model.resolutions[0],
            quality: 'medium',
            outputCount: 1,
            durationSeconds: 5,
        },
        references: [],
    } as const

    return { job: newJob(input), files: input }
}

interface LaunchOptions {
    /** Null where the key is not there any more. */
    readonly key?: Readonly<Record<string, string>> | null
    /** False once Erase all data ran. */
    readonly wanted?: boolean
}

/** Starts a run, which `engine` then ends its own way. */
function launch(
    input: RunInput,
    engine: (request: EngineRequest) => Promise<Blob[]>,
    { key = { apiKey: 'test-key' }, wanted = true }: LaunchOptions = {},
) {
    vi.mocked(runGeneration).mockImplementation(engine)

    return launchRun(input, () => Promise.resolve(key), {
        wanted: () => wanted,
        accepted: vi.fn(),
        adopt: vi.fn(),
        settle: vi.fn(),
        fail: vi.fn(),
        onPersisted: vi.fn(),
    })
}

/** A provider that takes the clip and then ends it with `error`. */
const takenThen = (error: Error) => (request: EngineRequest) => {
    request.onAccepted?.('ticket')

    return Promise.reject(error)
}

const FAILED = new GenerationError('The maker could not finish this video.')
const LOST = new LostTouchError('Umber could not reach the maker.')
const REFUSED = new AccessError('The maker rejected the key.')

beforeEach(async () => {
    vi.restoreAllMocks()
    await clearCreations()
    await Promise.all((await listPendingRuns()).map(({ id }) => removePendingRun(id)))
})

test.each<[string, 'maybe' | 'no', (request: EngineRequest) => Promise<Blob[]>]>([
    ['a maker refused', 'no', () => Promise.reject(FAILED)],
    [
        'failed after the maker took it',
        'maybe',
        (request) => {
            request.onAccepted?.()

            return Promise.reject(FAILED)
        },
    ],
    [
        'failed after the maker named its price',
        'maybe',
        (request) => {
            request.onCharged?.(0.04)

            return Promise.reject(FAILED)
        },
    ],
    ['lost its connection halfway', 'maybe', () => Promise.reject(LOST)],
])('an image run that %s was charged: %s', async (_, charged, engine) => {
    expect(await launch(newRun('image'), engine)).toEqual({ error: expect.any(String), charged })
    expect(await listUsage()).toMatchObject([{ failure: { charged } }])
    // Only a clip can be asked for again.
    expect(await listPendingRuns()).toEqual([])
})

test('a run started without a connection was never charged', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    expect(await launch(newRun('image'), () => Promise.reject(LOST))).toMatchObject({
        charged: 'no',
    })
})

test.each([
    ['fails', FAILED],
    ['loses its connection', LOST],
])('a clip that %s after Erase all data writes nothing down', async (_, error) => {
    await launch(newRun('video'), takenThen(error), { wanted: false })

    expect(await listPendingRuns()).toEqual([])
    expect(await listUsage()).toEqual([])
})

test('a clip keeps its ticket while its key is refused or gone, and only until it failed', async () => {
    const run = newRun('video')
    await launch(run, takenThen(REFUSED))
    const kept = [{ id: run.job.id, ticket: 'ticket' }]
    expect(await listPendingRuns()).toMatchObject(kept)

    await launch({ ...run, ticket: 'ticket' }, takenThen(FAILED), { key: null })
    expect(await listPendingRuns()).toMatchObject(kept)
    expect(await listUsage()).toEqual([])

    await launch({ ...run, ticket: 'ticket' }, () => Promise.reject(FAILED))
    expect(await listPendingRuns()).toEqual([])
    expect(await listUsage()).toMatchObject([{ id: run.job.id, failure: { charged: 'maybe' } }])
})

test('a run whose key was refused from the start has nothing to look for again', async () => {
    const run = await launch(newRun('video'), () => Promise.reject(REFUSED))

    expect(run).toEqual({ error: REFUSED.message, charged: 'no' })
    expect(await listPendingRuns()).toEqual([])
})
