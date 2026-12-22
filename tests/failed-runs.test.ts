import { beforeEach, expect, test, vi } from 'vitest'

import { bestOffer, defaultModel } from '../packages/ui/src/features/create/catalog'
import { clearCreations, listUsage } from '../packages/ui/src/features/gallery/creations-db'
import { runGeneration } from '../packages/ui/src/features/generate/engine'
import { GenerationError, LostTouchError } from '../packages/ui/src/features/generate/errors'
import { newJob } from '../packages/ui/src/features/generate/job'
import { listPendingRuns } from '../packages/ui/src/features/generate/pending-runs'
import type { EngineRequest } from '../packages/ui/src/features/generate/request'
import { launchRun } from '../packages/ui/src/features/generate/run'

/** What stays behind of a run that made nothing. */

vi.mock('../packages/ui/src/features/generate/engine', () => ({ runGeneration: vi.fn() }))

/** Starts a run of the default model, which `engine` then ends its own way. */
function launch(
    kind: 'image' | 'video',
    engine: (request: EngineRequest) => Promise<Blob[]>,
    wanted = () => true,
) {
    vi.mocked(runGeneration).mockImplementationOnce(engine)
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

    return launchRun(
        { job: newJob(input), files: input },
        () => Promise.resolve({ apiKey: 'test-key' }),
        {
            wanted,
            accepted: vi.fn(),
            adopt: vi.fn(),
            settle: vi.fn(),
            fail: vi.fn(),
            onPersisted: vi.fn(),
        },
    )
}

beforeEach(async () => {
    await clearCreations()
})

test.each([
    ['fails', new GenerationError('The maker could not finish this video.')],
    ['loses its connection', new LostTouchError('The maker is still working on this one.')],
])('a clip that %s after Erase all data writes nothing down', async (_, error) => {
    await launch(
        'video',
        (request) => {
            request.onAccepted?.('ticket')
            return Promise.reject(error)
        },
        () => false,
    )

    expect(await listPendingRuns()).toEqual([])
    expect(await listUsage()).toEqual([])
})
