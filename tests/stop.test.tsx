import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { bestOffer, findModel } from '../packages/ui/src/features/create/catalog'
import { allCreations, listUsage } from '../packages/ui/src/features/gallery/creations-db'
import { newJob } from '../packages/ui/src/features/generate/job'
import { listPendingRuns, savePendingRun } from '../packages/ui/src/features/generate/pending-runs'
import { forgetRun } from '../packages/ui/src/features/generate/stop-run'
import { setHttpTransport, type HttpTransport } from '../packages/ui/src/lib/http'
import { closeApp, find, notice, openApp, press, run, strike, type, vaultWith } from './app'
import { deliver } from './fake-engine'

/** Calling a run off from the bar. */

vi.mock('../packages/ui/src/features/generate/engine', () => import('./fake-engine'))

const words = () => find<HTMLTextAreaElement>('textarea').value

beforeEach(() => openApp('/', { vault: vaultWith(['google']) }))

afterEach(closeApp)

test('stopping brings the words back, says what it may cost and keeps nothing that still comes', async () => {
    type('textarea', 'a fox')
    find('textarea').focus()
    await strike('Enter')
    await press('Stop')

    expect(location.hash).toBe('#/')
    expect(words()).toBe('a fox')
    expect(notice()?.textContent).toMatch(/Google may still charge about \$/u)
    expect(await listUsage()).toEqual([
        expect.objectContaining({ failure: { reason: 'You stopped it.', charged: 'maybe' } }),
    ])

    await run(() => deliver('a fox'))
    expect(await allCreations()).toEqual([])
})

test('a clip at Runway is really called off, and does not come back after a restart', async () => {
    const model = findModel('video', 'gen-4-5')
    if (model === undefined) throw new Error('Missing model')
    const job = newJob({
        ...bestOffer(model, new Set(['runway'])),
        prompt: 'a fox',
        references: [],
        settings: {
            modelId: model.id,
            aspectRatio: model.aspectRatios[0],
            resolution: model.resolutions[0],
            quality: 'medium',
            outputCount: 1,
            durationSeconds: 5,
        },
    })
    const transport = vi.fn<HttpTransport>(() =>
        Promise.resolve({ status: 204, headers: {}, body: new Uint8Array() }),
    )
    setHttpTransport(transport)
    await savePendingRun({ id: job.id, job, ticket: 'task-1' })
    await forgetRun(job, () => Promise.resolve({ apiKey: 'test-key' }))

    expect(transport).toHaveBeenCalledWith(
        expect.objectContaining({
            method: 'DELETE',
            url: 'https://api.dev.runwayml.com/v1/tasks/task-1',
        }),
    )
    expect(await listPendingRuns()).toEqual([])
})
